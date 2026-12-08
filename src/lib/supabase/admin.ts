import "server-only";
import { createClient } from "@supabase/supabase-js";

// service role 클라이언트. RLS를 무시하므로 src/app/api 안에서만 import하고,
// 반드시 로그인과 역할·소유권을 확인한 뒤에 사용한다.
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
}
