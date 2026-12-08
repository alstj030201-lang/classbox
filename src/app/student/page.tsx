import Link from "next/link";
import { Suspense } from "react";
import { LogoutButton } from "@/components/logout-button";
import { requireRole } from "@/lib/auth";
import { formatDueAt, isPastDue } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";

type AssignmentRow = {
  id: string;
  title: string;
  due_at: string | null;
  submissions: { status: "submitted" | "graded" }[];
};

export default function StudentPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-8">
      <Suspense fallback={<p>잠시만 기다려 주세요.</p>}>
        <StudentHome />
      </Suspense>
    </main>
  );
}

function statusText({ submissions, due_at }: AssignmentRow) {
  const status = submissions[0]?.status;
  if (status === "graded") return "채점 완료";
  if (status === "submitted") return "제출함";
  return isPastDue(due_at) ? "미제출 (마감됨)" : "미제출";
}

async function StudentHome() {
  const profile = await requireRole("student");

  // RLS가 우리 반 과제와 내 제출만 보여 준다.
  const supabase = await createClient();
  const { data: assignments, error } = await supabase
    .from("assignments")
    .select("id, title, due_at, submissions(status)")
    .eq("submissions.student_id", profile.id)
    .order("created_at", { ascending: false })
    .returns<AssignmentRow[]>();
  if (error) throw new Error("과제 목록을 불러오지 못했습니다.", { cause: error });

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <h1 className="text-2xl font-bold break-keep">
          {profile.display_name} 학생, 반가워요!
        </h1>
        <LogoutButton />
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">우리 반 과제</h2>
        {assignments.length === 0 ? (
          <p>아직 과제가 없어요.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {assignments.map((assignment) => (
              <li key={assignment.id}>
                <Link
                  href={`/student/assignments/${assignment.id}`}
                  className="flex flex-col gap-1 rounded-lg border border-zinc-400 p-4"
                >
                  <span className="font-semibold break-words">{assignment.title}</span>
                  <span className="text-sm">마감일: {formatDueAt(assignment.due_at)}</span>
                  <span className="text-sm font-semibold">{statusText(assignment)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
