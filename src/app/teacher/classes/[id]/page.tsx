import Link from "next/link";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { formatDueAt } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validators";
import { CreateStudentsForm } from "./create-students-form";

type AssignmentRow = {
  id: string;
  title: string;
  due_at: string | null;
  submissions: { count: number }[];
};

export default function ClassPage({ params }: PageProps<"/teacher/classes/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-8">
      <Link href="/teacher" className="self-start py-2 underline">
        ← 내 반 목록
      </Link>
      <Suspense fallback={<p>잠시만 기다려 주세요.</p>}>
        {params.then(({ id }) => (
          <ClassDetail id={id} />
        ))}
      </Suspense>
    </main>
  );
}

async function ClassDetail({ id }: { id: string }) {
  const profile = await requireRole("teacher");
  if (!idSchema.safeParse(id).success) return <ClassNotFound />;

  const supabase = await createClient();
  const { data: classRow, error } = await supabase
    .from("classes")
    .select("id, name, code")
    .eq("id", id)
    .eq("teacher_id", profile.id)
    .maybeSingle();
  if (error) throw new Error("반을 불러오지 못했습니다.", { cause: error });
  if (!classRow) return <ClassNotFound />;

  const [studentResult, assignmentResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, student_no, display_name")
      .eq("class_id", classRow.id)
      .eq("role", "student")
      .order("student_no"),
    supabase
      .from("assignments")
      .select("id, title, due_at, submissions(count)")
      .eq("class_id", classRow.id)
      .order("created_at", { ascending: false })
      .returns<AssignmentRow[]>(),
  ]);
  if (studentResult.error || assignmentResult.error) {
    throw new Error("학생과 과제 목록을 불러오지 못했습니다.", {
      cause: studentResult.error ?? assignmentResult.error,
    });
  }
  const students = studentResult.data;
  const assignments = assignmentResult.data;

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold break-words">{classRow.name}</h1>
        <p className="mt-1">
          반 코드: <strong>{classRow.code}</strong>
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">과제 ({assignments.length}개)</h2>
          <Link
            href={`/teacher/assignments/new?classId=${classRow.id}`}
            className="flex min-h-12 items-center rounded-lg bg-blue-700 px-4 font-semibold text-white"
          >
            과제 만들기
          </Link>
        </div>
        {assignments.length === 0 ? (
          <p>아직 과제가 없어요.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {assignments.map((assignment) => (
              <li key={assignment.id}>
                <Link
                  href={`/teacher/assignments/${assignment.id}`}
                  className="flex flex-col gap-1 rounded-lg border border-zinc-400 p-4"
                >
                  <span className="font-semibold break-words">{assignment.title}</span>
                  <span className="text-sm">
                    마감일: {formatDueAt(assignment.due_at)} · 낸 학생:{" "}
                    {assignment.submissions[0]?.count ?? 0}명
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">학생 목록 ({students.length}명)</h2>
        {students.length === 0 ? (
          <p>아직 학생이 없어요. 아래에서 학생 계정을 만들어 주세요.</p>
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-zinc-400">
                <th scope="col" className="w-20 py-2">
                  번호
                </th>
                <th scope="col" className="py-2">
                  이름
                </th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.id} className="border-b border-zinc-300">
                  <td className="py-2">{student.student_no}</td>
                  <td className="py-2 break-words">{student.display_name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">학생 계정 만들기</h2>
        <p className="break-keep">
          한 번에 40명까지 만들 수 있어요. 이미 있는 번호는 건너뛰어요.
        </p>
        <CreateStudentsForm classId={classRow.id} />
      </section>
    </>
  );
}

function ClassNotFound() {
  return <h1 className="text-xl font-bold">반을 찾을 수 없어요.</h1>;
}
