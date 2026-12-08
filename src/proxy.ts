import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// 요청마다 로그인 세션을 확인하고, 만료됐으면 갱신한 쿠키를 전달한다.
// 권한 확인은 여기서 하지 않는다. 각 API와 화면에서 직접 확인한다.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          // 이번 요청을 처리할 서버 코드도 새 세션을 읽도록 요청 쿠키를 먼저 바꾼다.
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );

          // 앞서 설정한 응답 쿠키와 헤더를 잃지 않도록 새 응답에 옮긴다.
          const previous = response;
          response = NextResponse.next({ request });
          previous.cookies
            .getAll()
            .forEach((cookie) => response.cookies.set(cookie));
          ["cache-control", "expires", "pragma"].forEach((key) => {
            const value = previous.headers.get(key);
            if (value) response.headers.set(key, value);
          });

          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          // 세션 쿠키가 담긴 응답이 CDN에 저장돼 다른 사람에게 가지 않게 한다.
          Object.entries(headers).forEach(([key, value]) =>
            response.headers.set(key, value),
          );
        },
      },
    },
  );

  // 이 호출이 세션을 갱신한다. 지우면 로그인이 갑자기 풀릴 수 있다.
  await supabase.auth.getClaims();

  return response;
}

export const config = {
  matcher: [
    // 정적 파일과 이미지를 뺀 모든 경로 (API 포함)
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
