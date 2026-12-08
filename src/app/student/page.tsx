import { Suspense } from "react";
import { LogoutButton } from "@/components/logout-button";
import { requireRole } from "@/lib/auth";

export default function StudentPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-6 px-4 py-10 text-center">
      <Suspense fallback={<p>잠시만 기다려 주세요.</p>}>
        <Welcome />
      </Suspense>
    </main>
  );
}

async function Welcome() {
  const profile = await requireRole("student");
  return (
    <>
      <h1 className="text-2xl font-bold break-keep">
        {profile.display_name} 학생, 반가워요!
      </h1>
      <LogoutButton />
    </>
  );
}
