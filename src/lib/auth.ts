import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type Role = "teacher" | "student";

export type Profile = {
  id: string;
  role: Role;
  display_name: string;
};

// 로그인한 사용자의 프로필. 로그인하지 않았거나 프로필이 없으면 null.
// 쿠키를 읽으므로 서버 컴포넌트에서는 <Suspense> 안에서 부른다.
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();

  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;
  if (!userId) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("id, role, display_name")
    .eq("id", userId)
    .maybeSingle<Profile>();
  if (error) throw new Error("프로필을 불러오지 못했습니다.", { cause: error });

  return data;
});

// /teacher, /student 아래의 모든 페이지에서 부른다. 역할이 다르면 /login으로 보낸다.
// 레이아웃은 페이지를 옮길 때 다시 실행되지 않으므로 레이아웃에서 확인하지 않는다.
export async function requireRole(role: Role): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (profile?.role !== role) redirect("/login");
  return profile;
}
