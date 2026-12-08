import { fail, guard, ok, readJson } from "@/lib/api";
import { getCurrentProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { createStudentsSchema, idSchema } from "@/lib/validators";

const BATCH_SIZE = 5;

type NewStudent = {
  classId: string;
  classCode: string;
  studentNo: number;
  password: string;
};

async function createStudent(
  admin: ReturnType<typeof createAdminClient>,
  { classId, classCode, studentNo, password }: NewStudent,
): Promise<"created" | "failed" | "weak_password"> {
  const { data, error } = await admin.auth.admin.createUser({
    email: `${classCode}-${studentNo}@student.example.com`,
    password,
    email_confirm: true,
  });
  if (error) {
    if (error.code === "weak_password") return "weak_password";
    // email_exists: 예전 계정이 남아 있는 경우. 예전 비밀번호를 아는 사람이
    // 들어올 수 있으므로 이 반에 자동으로 연결하지 않는다.
    console.error("학생 계정 만들기 실패:", error.code ?? error.name);
    return "failed";
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: data.user.id,
    role: "student",
    display_name: `${studentNo}번`,
    class_id: classId,
    student_no: studentNo,
  });
  if (profileError) {
    console.error("학생 프로필 저장 실패:", profileError.code);
    // 다시 시도할 수 있도록 방금 만든 계정을 지운다.
    const { error: deleteError } = await admin.auth.admin.deleteUser(data.user.id);
    if (deleteError) {
      // 이 계정은 Supabase 대시보드에서 직접 지워야 하므로 id를 남긴다.
      console.error(
        "학생 계정 되돌리기 실패:",
        deleteError.code ?? deleteError.name,
        data.user.id,
      );
    }
    return "failed";
  }
  return "created";
}

// 학생 계정 한꺼번에 만들기
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/classes/[id]/students">,
) {
  return guard(async () => {
    const profile = await getCurrentProfile();
    if (!profile) return fail("먼저 로그인해 주세요.", 401);

    const parsed = createStudentsSchema.safeParse(await readJson(request));
    if (!parsed.success) return fail(parsed.error.issues[0].message, 400);
    const { startNo, endNo, password } = parsed.data;

    if (profile.role !== "teacher") {
      return fail("선생님만 학생 계정을 만들 수 있어요.", 403);
    }

    // 없는 반과 남의 반을 구분할 수 없게 똑같이 404로 응답한다.
    const classId = idSchema.safeParse((await ctx.params).id);
    if (!classId.success) return fail("반을 찾을 수 없어요.", 404);

    const supabase = await createClient();
    const { data: classRow, error: classError } = await supabase
      .from("classes")
      .select("id, code")
      .eq("id", classId.data)
      .eq("teacher_id", profile.id)
      .maybeSingle();
    if (classError) throw new Error(`반 조회 실패 ${classError.code}`);
    if (!classRow) return fail("반을 찾을 수 없어요.", 404);

    const { data: existing, error: existingError } = await supabase
      .from("profiles")
      .select("student_no")
      .eq("class_id", classRow.id)
      .gte("student_no", startNo)
      .lte("student_no", endNo);
    if (existingError) throw new Error(`학생 조회 실패 ${existingError.code}`);

    const taken = new Set(existing.map((row) => row.student_no));
    const numbers = Array.from(
      { length: endNo - startNo + 1 },
      (_, i) => startNo + i,
    ).filter((no) => !taken.has(no));

    // 여기부터 RLS를 무시하는 클라이언트를 쓴다. 담임 확인이 끝난 뒤여야 한다.
    const admin = createAdminClient();
    let created = 0;
    const failed: number[] = [];

    for (let i = 0; i < numbers.length; i += BATCH_SIZE) {
      const batch = numbers.slice(i, i + BATCH_SIZE);
      const results = await Promise.all(
        batch.map((studentNo) =>
          createStudent(admin, {
            classId: classRow.id,
            classCode: classRow.code,
            studentNo,
            password,
          }),
        ),
      );
      // 비밀번호가 모두 같으므로 하나가 거절되면 나머지도 거절된다.
      if (results.includes("weak_password")) {
        return fail("비밀번호가 너무 쉬워요. 다른 비밀번호를 써 주세요.", 400);
      }
      results.forEach((result, index) => {
        if (result === "created") created += 1;
        else failed.push(batch[index]);
      });
    }

    // 요청이 겹쳐 그사이 다른 요청이 만든 번호는 실패가 아니라 건너뜀으로 센다.
    const madeElsewhere = new Set<number>();
    if (failed.length > 0) {
      const { data: rechecked } = await supabase
        .from("profiles")
        .select("student_no")
        .eq("class_id", classRow.id)
        .in("student_no", failed);
      rechecked?.forEach((row) => madeElsewhere.add(row.student_no));
    }

    return ok({
      created,
      skipped: taken.size + madeElsewhere.size,
      failed: failed.filter((no) => !madeElsewhere.has(no)),
    });
  });
}
