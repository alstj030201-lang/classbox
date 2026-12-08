import { fail, guard, ok, readJson } from "@/lib/api";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createClassSchema } from "@/lib/validators";

// 반 만들기
export async function POST(request: Request) {
  return guard(async () => {
    const profile = await getCurrentProfile();
    if (!profile) return fail("먼저 로그인해 주세요.", 401);

    const parsed = createClassSchema.safeParse(await readJson(request));
    if (!parsed.success) return fail(parsed.error.issues[0].message, 400);

    if (profile.role !== "teacher") {
      return fail("선생님만 반을 만들 수 있어요.", 403);
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("classes")
      .insert({ ...parsed.data, teacher_id: profile.id })
      .select("id")
      .single();

    if (error) {
      // 23505: 반 코드가 이미 있음
      if (error.code === "23505") {
        return fail("이미 쓰고 있는 반 코드예요. 다른 코드를 써 주세요.", 409);
      }
      console.error("반 만들기 실패:", error.code);
      return fail("반을 만들지 못했어요. 잠시 뒤에 다시 해 주세요.", 500);
    }
    return ok({ id: data.id }, 201);
  });
}
