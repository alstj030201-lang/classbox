import Link from "next/link";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validators";
import { CreateStudentsForm } from "./create-students-form";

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

  const { data: students, error: studentsError } = await supabase
    .from("profiles")
    .select("id, student_no, display_name")
    .eq("class_id", classRow.id)
    .eq("role", "student")
    .order("student_no");
  if (studentsError) {
    throw new Error("학생 목록을 불러오지 못했습니다.", { cause: studentsError });
  }

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold break-words">{classRow.name}</h1>
        <p className="mt-1">
          반 코드: <strong>{classRow.code}</strong>
        </p>
      </div>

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
