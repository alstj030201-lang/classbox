import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";

// 서버 컴포넌트와 API에서 쓰는 클라이언트. 로그인한 사용자 권한(RLS)으로 동작한다.
// 요청마다 새로 만들어야 하므로 전역 변수에 담아 두지 않는다.
// cookies()를 읽으므로 서버 컴포넌트에서는 <Suspense> 안에서 사용한다. (Cache Components)
export async function createClient() {
  // Supabase는 로그인 만료를 확인하려고 현재 시각(Date.now())을 읽는다.
  // 미리 만들어 두는 화면에 섞이지 않고 실제 요청 때만 실행되게 한다.
  await io();
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // 서버 컴포넌트에서는 쿠키를 쓸 수 없다. 세션 갱신은 src/proxy.ts가 맡는다.
          }
        },
      },
    },
  );
}
