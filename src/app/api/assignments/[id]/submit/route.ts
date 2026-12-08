import { randomUUID } from "node:crypto";
import { fail, guard, ok, readJson } from "@/lib/api";
import { getCurrentProfile } from "@/lib/auth";
import { formatDueAt, isPastDue } from "@/lib/date";
import { findAnswerProblem, gradeAnswers, type GradingQuestion } from "@/lib/grading";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { idSchema, submitSchema } from "@/lib/validators";

const ALREADY_SUBMITTED = "이미 낸 과제예요.";
const BROKEN_ASSIGNMENT = "과제에 문제가 있어요. 선생님께 말씀드려 주세요.";

// 과제 제출과 객관식 자동 채점. 응답에는 정답도 문항별 결과도 넣지 않는다.
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/assignments/[id]/submit">,
) {
  return guard(async () => {
    const profile = await getCurrentProfile();
    if (!profile) return fail("먼저 로그인해 주세요.", 401);

    const parsed = submitSchema.safeParse(await readJson(request));
    if (!parsed.success) return fail(parsed.error.issues[0].message, 400);
    const { answers } = parsed.data;

    if (profile.role !== "student") {
      return fail("학생만 과제를 낼 수 있어요.", 403);
    }

    const id = idSchema.safeParse((await ctx.params).id);
    if (!id.success) return fail("과제를 찾을 수 없어요.", 404);

    // RLS가 우리 반 과제만 보여 준다. 다른 반 과제와 없는 과제는 똑같이 404.
    const supabase = await createClient();
    const { data: assignment, error: assignmentError } = await supabase
      .from("assignments")
      .select("id, due_at")
      .eq("id", id.data)
      .maybeSingle();
    if (assignmentError) throw new Error(`과제 조회 실패 ${assignmentError.code}`);
    if (!assignment) return fail("과제를 찾을 수 없어요.", 404);

    const { data: existing, error: existingError } = await supabase
      .from("submissions")
      .select("id")
      .eq("assignment_id", assignment.id)
      .eq("student_id", profile.id)
      .maybeSingle();
    if (existingError) throw new Error(`제출 조회 실패 ${existingError.code}`);
    if (existing) return fail(ALREADY_SUBMITTED, 409);

    if (isPastDue(assignment.due_at)) {
      return fail(
        `마감이 지나서 낼 수 없어요. (마감: ${formatDueAt(assignment.due_at)})`,
        403,
      );
    }

    const { data: questions, error: questionError } = await supabase
      .from("questions")
      .select("id, order_no, type, options, points")
      .eq("assignment_id", assignment.id)
      .order("order_no")
      .returns<GradingQuestion[]>();
    if (questionError) throw new Error(`문항 조회 실패 ${questionError.code}`);
    if (questions.length === 0) {
      console.error("문항이 없는 과제:", assignment.id);
      return fail(BROKEN_ASSIGNMENT, 500);
    }

    const problem = findAnswerProblem(questions, answers);
    if (problem) return fail(problem, 400);

    // 여기부터 RLS를 무시하는 클라이언트를 쓴다. 정답은 채점에만 쓰고 밖으로 내보내지 않는다.
    const admin = createAdminClient();
    const { data: keys, error: keyError } = await admin
      .from("answer_keys")
      .select("question_id, answer")
      .in(
        "question_id",
        questions.map((question) => question.id),
      );
    if (keyError) throw new Error(`정답 조회 실패 ${keyError.code}`);

    const graded = gradeAnswers(
      questions,
      answers,
      new Map(keys.map((key) => [key.question_id, key.answer])),
    );
    if (!graded) {
      console.error("정답이 없는 객관식이 있는 과제:", assignment.id);
      return fail(BROKEN_ASSIGNMENT, 500);
    }

    // 점수는 답까지 모두 저장된 뒤 마지막에 쓴다. 먼저 쓰면 일부러 저장을 실패시키고
    // 지워지기 전의 점수를 읽는 일을 되풀이해 정답을 알아낼 수 있다.
    const submissionId = randomUUID();
    const save = async () => {
      const submission = await admin.from("submissions").insert({
        id: submissionId,
        assignment_id: assignment.id,
        student_id: profile.id,
      });
      if (submission.error) return submission.error;

      const answer = await admin
        .from("answers")
        .insert(graded.rows.map((row) => ({ ...row, submission_id: submissionId })));
      if (answer.error) return answer.error;

      const score = await admin
        .from("submissions")
        .update({
          auto_score: graded.autoScore,
          // 서술형이 없으면 바로 채점이 끝난다.
          total_score: graded.hasEssay ? null : graded.autoScore,
          status: graded.hasEssay ? "submitted" : "graded",
        })
        .eq("id", submissionId);
      return score.error;
    };

    const saveError = await save();
    if (saveError) {
      // 이번 요청이 만든 제출만 지운다. 먼저 저장된 다른 제출은 id가 달라 그대로 남는다.
      const { error: deleteError } = await admin
        .from("submissions")
        .delete()
        .eq("id", submissionId);
      if (deleteError) {
        console.error("제출 되돌리기 실패:", deleteError.code, submissionId);
      }
      // 23505: 거의 동시에 두 번 낸 경우
      if (saveError.code === "23505") return fail(ALREADY_SUBMITTED, 409);
      console.error("제출 저장 실패:", saveError.code);
      return fail("과제를 내지 못했어요. 잠시 뒤에 다시 해 주세요.", 500);
    }

    return ok({ submitted: true }, 201);
  });
}
