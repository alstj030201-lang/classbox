import { fail, guard, ok, readJson } from "@/lib/api";
import { getCurrentProfile } from "@/lib/auth";
import { isPastDue } from "@/lib/date";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { gradeSchema, idSchema } from "@/lib/validators";

type SubmissionRow = {
  id: string;
  assignment_id: string;
  assignments: { due_at: string | null };
};

const MAX_TOTAL_ATTEMPTS = 5;

// 저장된 점수로 제출의 점수와 상태를 정한다. 점수가 빈 서술형이 있으면 채점 대기다.
function summarize(
  questions: { id: string; type: string }[],
  scores: Map<string, number | null>,
) {
  let choiceScore = 0;
  let essayScore = 0;
  let complete = true;
  for (const { id, type } of questions) {
    const score = scores.get(id) ?? null;
    if (score === null) complete = false;
    else if (type === "choice") choiceScore += score;
    else essayScore += score;
  }
  return {
    auto_score: choiceScore,
    total_score: complete ? choiceScore + essayScore : null,
    status: complete ? "graded" : "submitted",
  };
}

// 서술형 채점. 객관식 점수와 학생이 쓴 답은 바꾸지 않는다.
export async function PATCH(
  request: Request,
  ctx: RouteContext<"/api/submissions/[id]/grade">,
) {
  return guard(async () => {
    const profile = await getCurrentProfile();
    if (!profile) return fail("먼저 로그인해 주세요.", 401);

    const parsed = gradeSchema.safeParse(await readJson(request));
    if (!parsed.success) return fail(parsed.error.issues[0].message, 400);
    const { grades } = parsed.data;

    if (profile.role !== "teacher") {
      return fail("선생님만 채점할 수 있어요.", 403);
    }

    // 내가 담임인 반의 제출인지 확인한다. 없는 제출과 남의 제출은 똑같이 404.
    const id = idSchema.safeParse((await ctx.params).id);
    if (!id.success) return fail("제출을 찾을 수 없어요.", 404);
    const supabase = await createClient();
    const { data: submission, error: submissionError } = await supabase
      .from("submissions")
      .select("id, assignment_id, assignments!inner(due_at, classes!inner(teacher_id))")
      .eq("id", id.data)
      .eq("assignments.classes.teacher_id", profile.id)
      .maybeSingle<SubmissionRow>();
    if (submissionError) throw new Error(`제출 조회 실패 ${submissionError.code}`);
    if (!submission) return fail("제출을 찾을 수 없어요.", 404);

    // 총점이 저장되면 학생이 DB에 직접 요청해 볼 수 있으므로 마감 전에는 채점하지 않는다.
    const dueAt = submission.assignments.due_at;
    if (dueAt !== null && !isPastDue(dueAt)) {
      return fail("마감이 지난 뒤에 채점할 수 있어요.", 403);
    }

    const readAnswers = async () => {
      const { data, error } = await supabase
        .from("answers")
        .select("question_id, score")
        .eq("submission_id", submission.id)
        .returns<{ question_id: string; score: number | null }[]>();
      if (error) throw new Error(`답 조회 실패 ${error.code}`);
      return new Map(data.map((answer) => [answer.question_id, answer.score]));
    };

    const { data: questions, error: questionError } = await supabase
      .from("questions")
      .select("id, order_no, type, points")
      .eq("assignment_id", submission.assignment_id);
    if (questionError) throw new Error(`문항 조회 실패 ${questionError.code}`);

    const before = await readAnswers();
    if (
      questions.length === 0 ||
      questions.some(
        (q) => !before.has(q.id) || (q.type === "choice" && before.get(q.id) === null),
      )
    ) {
      return fail("답이 빠진 제출이라 채점할 수 없어요.", 409);
    }

    const essays = new Map(
      questions.filter((q) => q.type === "essay").map((q) => [q.id, q]),
    );
    if (new Set(grades.map((g) => g.questionId)).size !== grades.length) {
      return fail("같은 문항이 두 번 들어 있어요.", 400);
    }
    for (const { questionId, score } of grades) {
      const question = essays.get(questionId);
      if (!question) return fail("서술형 문항만 채점할 수 있어요.", 400);
      if (score !== null && score > question.points) {
        return fail(
          `${question.order_no}번 문항은 ${question.points}점까지 줄 수 있어요.`,
          400,
        );
      }
    }

    // 먼저 "채점 대기"로 바꿔서, 도중에 실패해도 틀린 총점이 "채점 완료"로 남지 않게 한다.
    const { error: resetError } = await supabase
      .from("submissions")
      .update({ status: "submitted", total_score: null })
      .eq("id", submission.id);
    if (resetError) throw new Error(`채점 준비 실패 ${resetError.code}`);

    const results = await Promise.all(
      grades.map(({ questionId, score, feedback }) =>
        supabase
          .from("answers")
          .update({ score, feedback: feedback || null })
          .eq("submission_id", submission.id)
          .eq("question_id", questionId),
      ),
    );
    const saveError = results.find((result) => result.error)?.error;
    if (saveError) {
      console.error("채점 저장 실패:", saveError.code);
      return fail("채점을 모두 저장하지 못했어요. 다시 저장해 주세요.", 500);
    }

    // 교사 권한으로는 auto_score를 고칠 수 없어 여기서만 admin을 쓴다. 담임 확인은 위에서 끝났다.
    // 제출 도중 서버가 멈춰 auto_score가 0으로 남은 경우도 함께 바로잡는다.
    const admin = createAdminClient();

    // 총점은 저장된 점수를 읽어 계산한다. 쓴 뒤에 다시 읽어서, 그사이 다른 창에서
    // 점수를 바꿨으면 다시 계산한다. 그래야 틀린 총점이 남지 않는다.
    let current = summarize(questions, await readAnswers());
    for (let attempt = 0; attempt < MAX_TOTAL_ATTEMPTS; attempt += 1) {
      const { error: totalError } = await admin
        .from("submissions")
        .update(current)
        .eq("id", submission.id);
      if (totalError) {
        console.error("총점 저장 실패:", totalError.code);
        break;
      }
      const latest = summarize(questions, await readAnswers());
      if (
        latest.status === current.status &&
        latest.total_score === current.total_score &&
        latest.auto_score === current.auto_score
      ) {
        return ok({ status: current.status });
      }
      current = latest;
    }
    return fail("총점을 저장하지 못했어요. 다시 저장해 주세요.", 500);
  });
}
