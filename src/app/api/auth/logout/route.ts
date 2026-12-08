import { createClient } from "@/lib/supabase/server";

const headers = { "Cache-Control": "private, no-store" };

// 이미 로그아웃된 상태에서 불러도 성공으로 처리한다.
export async function POST() {
  const supabase = await createClient();
  // 지금 쓰는 기기에서만 로그아웃한다.
  const { error } = await supabase.auth.signOut({ scope: "local" });

  if (error) {
    console.error("로그아웃 실패:", error.code ?? error.name);
    return Response.json(
      { error: "로그아웃하지 못했어요. 다시 눌러 주세요." },
      { status: 500, headers },
    );
  }
  return Response.json({ redirectTo: "/login" }, { headers });
}
