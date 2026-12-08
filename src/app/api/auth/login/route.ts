import { createClient } from "@/lib/supabase/server";
import { loginSchema } from "@/lib/validators";

// 세션 쿠키가 담긴 응답이 저장돼 다른 사람에게 가지 않게 한다.
const headers = { "Cache-Control": "private, no-store" };

function fail(error: string, status: number) {
  return Response.json({ error }, { status, headers });
}

// 로그인하는 API라서 로그인 확인 단계는 없다.
export async function POST(request: Request) {
  // 다른 사이트의 폼이 몰래 로그인시키지 못하게 JSON 요청만 받는다.
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.split(";")[0].trim().toLowerCase() !== "application/json") {
    return fail("로그인 화면에서 다시 해 주세요.", 400);
  }

  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return fail(parsed.error.issues[0].message, 400);
  }

  const input = parsed.data;
  const email =
    input.type === "teacher"
      ? input.email
      : `${input.classCode}-${input.studentNo}@student.example.com`;

  const supabase = await createClient();
  const { data: auth, error: authError } =
    await supabase.auth.signInWithPassword({ email, password: input.password });

  if (authError) {
    // 계정이 있는지 추측할 수 없도록 같은 문구를 쓴다.
    const rejected = ["invalid_credentials", "email_not_confirmed", "user_banned"];
    if (authError.code && rejected.includes(authError.code)) {
      return fail("입력한 내용이 맞지 않아요. 다시 확인해 주세요.", 401);
    }
    console.error("로그인 실패:", authError.code ?? authError.name);
    return fail("지금은 로그인할 수 없어요. 잠시 뒤에 다시 해 주세요.", 500);
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", auth.user.id)
    .maybeSingle();

  if (profileError || !profile) {
    await supabase.auth.signOut({ scope: "local" });
    if (profileError) {
      console.error("프로필 조회 실패:", profileError.code);
      return fail("지금은 로그인할 수 없어요. 잠시 뒤에 다시 해 주세요.", 500);
    }
    return fail(
      "아직 준비되지 않은 계정이에요. 선생님께 말씀드려 주세요.",
      403,
    );
  }

  const redirectTo = profile.role === "teacher" ? "/teacher" : "/student";
  return Response.json({ redirectTo }, { headers });
}
