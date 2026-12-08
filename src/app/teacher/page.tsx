import Link from "next/link";
import { Suspense } from "react";
import { LogoutButton } from "@/components/logout-button";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CreateClassForm } from "./create-class-form";

export default function TeacherPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-8">
      <Suspense fallback={<p>잠시만 기다려 주세요.</p>}>
        <TeacherHome />
      </Suspense>
    </main>
  );
}

async function TeacherHome() {
  const profile = await requireRole("teacher");

  const supabase = await createClient();
  const { data: classes, error } = await supabase
    .from("classes")
    .select("id, name, code")
    .eq("teacher_id", profile.id)
    .order("created_at");
  if (error) throw new Error("반 목록을 불러오지 못했습니다.", { cause: error });

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <h1 className="text-2xl font-bold break-keep">
          {profile.display_name} 선생님, 환영합니다!
        </h1>
        <LogoutButton />
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">내 반</h2>
        {classes.length === 0 ? (
          <p>아직 반이 없어요. 아래에서 반을 만들어 주세요.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {classes.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/teacher/classes/${item.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-400 p-4"
                >
                  <span className="min-w-0 font-semibold break-words">{item.name}</span>
                  <span>반 코드: {item.code}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">반 만들기</h2>
        <CreateClassForm />
      </section>
    </>
  );
}
