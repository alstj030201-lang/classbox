// 우리반 과제함 메인 화면
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentProfile } from "@/lib/auth";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-2 px-4 text-center">
      <h1 className="text-2xl font-bold">우리반 과제함</h1>
      <Suspense fallback={<p>잠시만 기다려 주세요.</p>}>
        <GoToMyPage />
      </Suspense>
    </main>
  );
}

// 로그인 상태와 역할에 맞는 화면으로 보낸다.
async function GoToMyPage(): Promise<null> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  redirect(profile.role === "teacher" ? "/teacher" : "/student");
}
