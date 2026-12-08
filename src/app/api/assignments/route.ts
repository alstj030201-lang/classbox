import { randomUUID } from "node:crypto";
import { fail, guard, ok, readJson } from "@/lib/api";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAssignmentSchema } from "@/lib/validators";

// 과제 만들기
export async function POST(request: Request) {
  return guard(async () => {
    const profile = await getCurrentProfile();
    if (!profile) return fail("먼저 로그인해 주세요.", 401);

    const parsed = createAssignmentSchema.safeParse(await readJson(request));
    if (!parsed.success) {
      const { path, message } = parsed.error.issues[0];
      // 몇 번 문항이 잘못됐는지 알려 준다.
      const index = path[0] === "questions" ? path[1] : undefined;
      return fail(
        typeof index === "number" ? `${index + 1}번 문항: ${message}` : message,
        400,
      );
    }
    const { classId, title, description, dueAt, questions } = parsed.data;

    if (profile.role !== "teacher") {
      return fail("선생님만 과제를 만들 수 있어요.", 403);
    }

    const supabase = await createClient();
    const { data: classRow, error: classError } = await supabase
      .from("classes")
      .select("id")
      .eq("id", classId)
      .eq("teacher_id", profile.id)
      .maybeSingle();
    if (classError) throw new Error(`반 조회 실패 ${classError.code}`);
    if (!classRow) return fail("반을 찾을 수 없어요.", 404);

    // id를 미리 정해 두면 어느 단계에서 실패해도 되돌릴 수 있다.
    const assignmentId = randomUUID();
    const rows = questions.map((question, index) => ({
      question,
      row: {
        id: randomUUID(),
        assignment_id: assignmentId,
        order_no: index + 1,
        type: question.type,
        prompt: question.prompt,
        options: question.type === "choice" ? question.options : null,
        points: question.points,
      },
    }));
    // 정답은 학생이 볼 수 있는 questions가 아니라 answer_keys에만 넣는다.
    const answerKeys = rows.flatMap(({ question, row }) =>
      question.type === "choice"
        ? [{ question_id: row.id, answer: String(question.answer) }]
        : [],
    );

    const save = async () => {
      const assignment = await supabase.from("assignments").insert({
        id: assignmentId,
        class_id: classRow.id,
        title,
        description,
        due_at: dueAt,
      });
      if (assignment.error) return assignment.error;

      const question = await supabase
        .from("questions")
        .insert(rows.map(({ row }) => row));
      if (question.error) return question.error;

      if (answerKeys.length === 0) return null;
      return (await supabase.from("answer_keys").insert(answerKeys)).error;
    };

    const saveError = await save();
    if (saveError) {
      console.error("과제 저장 실패:", saveError.code);
      // 과제를 지우면 문항과 정답도 함께 지워진다.
      const { error: deleteError } = await supabase
        .from("assignments")
        .delete()
        .eq("id", assignmentId);
      if (deleteError) {
        console.error("과제 되돌리기 실패:", deleteError.code, assignmentId);
      }
      return fail("과제를 저장하지 못했어요. 잠시 뒤에 다시 해 주세요.", 500);
    }

    return ok({ id: assignmentId }, 201);
  });
}
