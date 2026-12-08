import Link from "next/link";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validators";
import { CreateAssignmentForm } from "./create-assignment-form";

export default function NewAssignmentPage({
  searchParams,
}: PageProps<"/teacher/assignments/new">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p>잠시만 기다려 주세요.</p>}>
        {searchParams.then(({ classId }) => (
          <NewAssignment classId={classId} />
        ))}
      </Suspense>
    </main>
  );
}

async function NewAssignment({ classId }: { classId: string | string[] | undefined }) {
  const profile = await requireRole("teacher");
  const id = idSchema.safeParse(classId);
  if (!id.success) return <ClassNotFound />;

  const supabase = await createClient();
  const { data: classRow, error } = await supabase
    .from("classes")
    .select("id, name")
    .eq("id", id.data)
    .eq("teacher_id", profile.id)
    .maybeSingle();
  if (error) throw new Error("반을 불러오지 못했습니다.", { cause: error });
  if (!classRow) return <ClassNotFound />;

  return (
    <>
      <Link
        href={`/teacher/classes/${classRow.id}`}
        className="self-start py-2 break-words underline"
      >
        ← {classRow.name}
      </Link>
      <h1 className="text-2xl font-bold">과제 만들기</h1>
      {/* key: 다른 반에서 쓰던 내용이 섞이지 않게 반마다 새 폼을 쓴다. */}
      <CreateAssignmentForm key={classRow.id} classId={classRow.id} />
    </>
  );
}

function ClassNotFound() {
  return (
    <>
      <h1 className="text-xl font-bold">반을 찾을 수 없어요.</h1>
      <Link href="/teacher" className="self-start py-2 underline">
        ← 내 반 목록
      </Link>
    </>
  );
}
