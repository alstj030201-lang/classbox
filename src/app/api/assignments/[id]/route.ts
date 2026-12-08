import { fail, guard, ok, readJson } from "@/lib/api";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { idSchema, updateAssignmentSchema } from "@/lib/validators";

type Context = RouteContext<"/api/assignments/[id]">;

// 내가 담임인 반의 과제인지 확인한다. 없는 과제와 남의 과제는 똑같이 null.
async function findMyAssignment(
  supabase: Awaited<ReturnType<typeof createClient>>,
  id: string,
  teacherId: string,
) {
  if (!idSchema.safeParse(id).success) return null;
  const { data, error } = await supabase
    .from("assignments")
    .select("id, class_id, classes!inner(teacher_id)")
    .eq("id", id)
    .eq("classes.teacher_id", teacherId)
    .maybeSingle();
  if (error) throw new Error(`과제 조회 실패 ${error.code}`);
  return data;
}

// 과제 수정 (제목, 설명, 마감일만)
export async function PATCH(request: Request, ctx: Context) {
  return guard(async () => {
    const profile = await getCurrentProfile();
    if (!profile) return fail("먼저 로그인해 주세요.", 401);

    const parsed = updateAssignmentSchema.safeParse(await readJson(request));
    if (!parsed.success) return fail(parsed.error.issues[0].message, 400);
    const { title, description, dueAt } = parsed.data;

    if (profile.role !== "teacher") {
      return fail("선생님만 과제를 고칠 수 있어요.", 403);
    }
    const supabase = await createClient();
    const assignment = await findMyAssignment(
      supabase,
      (await ctx.params).id,
      profile.id,
    );
    if (!assignment) return fail("과제를 찾을 수 없어요.", 404);

    const { error } = await supabase
      .from("assignments")
      .update({ title, description, due_at: dueAt })
      .eq("id", assignment.id);
    if (error) throw new Error(`과제 수정 실패 ${error.code}`);

    return ok({ id: assignment.id });
  });
}

// 과제 삭제 (문항, 정답, 학생 제출물도 함께 지워진다)
export async function DELETE(_request: Request, ctx: Context) {
  return guard(async () => {
    const profile = await getCurrentProfile();
    if (!profile) return fail("먼저 로그인해 주세요.", 401);

    if (profile.role !== "teacher") {
      return fail("선생님만 과제를 지울 수 있어요.", 403);
    }
    const supabase = await createClient();
    const assignment = await findMyAssignment(
      supabase,
      (await ctx.params).id,
      profile.id,
    );
    if (!assignment) return fail("과제를 찾을 수 없어요.", 404);

    const { error } = await supabase
      .from("assignments")
      .delete()
      .eq("id", assignment.id);
    if (error) throw new Error(`과제 삭제 실패 ${error.code}`);

    return ok({ classId: assignment.class_id });
  });
}
