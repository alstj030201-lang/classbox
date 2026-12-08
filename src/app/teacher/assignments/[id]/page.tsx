import Link from "next/link";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { formatDueAt } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validators";
import { AssignmentActions } from "./assignment-actions";

type Question = {
  id: string;
  order_no: number;
  type: "choice" | "essay";
  prompt: string;
  options: string[] | null;
  points: number;
};

type Submission = {
  id: string;
  student_id: string;
  auto_score: number;
  total_score: number | null;
  status: "submitted" | "graded";
};

type Student = { id: string; student_no: number; display_name: string };

export default function AssignmentPage({
  params,
}: PageProps<"/teacher/assignments/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p>잠시만 기다려 주세요.</p>}>
        {params.then(({ id }) => (
          <AssignmentDetail id={id} />
        ))}
      </Suspense>
    </main>
  );
}

async function AssignmentDetail({ id }: { id: string }) {
  const profile = await requireRole("teacher");
  if (!idSchema.safeParse(id).success) return <AssignmentNotFound />;

  const supabase = await createClient();
  const { data: assignment, error } = await supabase
    .from("assignments")
    .select("id, class_id, title, description, due_at, classes!inner(teacher_id)")
    .eq("id", id)
    .eq("classes.teacher_id", profile.id)
    .maybeSingle();
  if (error) throw new Error("과제를 불러오지 못했습니다.", { cause: error });
  if (!assignment) return <AssignmentNotFound />;

  // 여기부터는 담임 확인이 끝난 뒤다. 정답(answer_keys)은 이 화면에서만 읽는다.
  const [questionResult, submissionResult, studentResult] = await Promise.all([
    supabase
      .from("questions")
      .select("id, order_no, type, prompt, options, points")
      .eq("assignment_id", assignment.id)
      .order("order_no")
      .returns<Question[]>(),
    supabase
      .from("submissions")
      .select("id, student_id, auto_score, total_score, status")
      .eq("assignment_id", assignment.id)
      .returns<Submission[]>(),
    supabase
      .from("profiles")
      .select("id, student_no, display_name")
      .eq("class_id", assignment.class_id)
      .eq("role", "student")
      .order("student_no")
      .returns<Student[]>(),
  ]);
  if (questionResult.error || submissionResult.error || studentResult.error) {
    throw new Error("과제 내용을 불러오지 못했습니다.", {
      cause: questionResult.error ?? submissionResult.error ?? studentResult.error,
    });
  }
  const questions = questionResult.data;

  const { data: answerKeys, error: answerError } = await supabase
    .from("answer_keys")
    .select("question_id, answer")
    .in(
      "question_id",
      questions.map((question) => question.id),
    );
  if (answerError) {
    throw new Error("정답을 불러오지 못했습니다.", { cause: answerError });
  }
  const answers = new Map(answerKeys.map((key) => [key.question_id, key.answer]));
  const submissionCount = submissionResult.data.length;

  return (
    <>
      <Link
        href={`/teacher/classes/${assignment.class_id}`}
        className="self-start py-2 underline"
      >
        ← 반으로 돌아가기
      </Link>

      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold break-words">{assignment.title}</h1>
        <p>마감일: {formatDueAt(assignment.due_at)}</p>
        <p>낸 학생: {submissionCount}명</p>
        {assignment.description && (
          <p className="break-words whitespace-pre-wrap">{assignment.description}</p>
        )}
      </div>

      <AssignmentActions
        id={assignment.id}
        title={assignment.title}
        description={assignment.description}
        dueAt={assignment.due_at}
        submissionCount={submissionCount}
      />

      <SubmissionTable
        students={studentResult.data}
        submissions={submissionResult.data}
        hasEssay={questions.some((question) => question.type === "essay")}
      />

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-bold">
          문항 {questions.length}개, 모두{" "}
          {questions.reduce((sum, question) => sum + question.points, 0)}점
        </h2>
        <ol className="flex flex-col gap-4">
          {questions.map((question) => (
            <li
              key={question.id}
              className="flex flex-col gap-2 rounded-lg border border-zinc-400 p-4"
            >
              <p className="text-sm">
                {question.order_no}번 · {question.type === "choice" ? "객관식" : "서술형"} ·{" "}
                {question.points}점
              </p>
              <p className="font-semibold break-words whitespace-pre-wrap">
                {question.prompt}
              </p>
              {question.options && (
                <ol className="flex flex-col gap-1">
                  {question.options.map((option, index) => {
                    const isAnswer = answers.get(question.id) === String(index + 1);
                    return (
                      <li
                        key={index}
                        className={`break-words ${isAnswer ? "font-bold text-green-700 dark:text-green-400" : ""}`}
                      >
                        {index + 1}. {option}
                        {isAnswer && " (정답)"}
                      </li>
                    );
                  })}
                </ol>
              )}
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

// 넓은 화면에서는 표, 좁은 화면에서는 학생별 카드로 보인다.
function SubmissionTable({
  students,
  submissions,
  hasEssay,
}: {
  students: Student[];
  submissions: Submission[];
  hasEssay: boolean;
}) {
  const byStudent = new Map(submissions.map((s) => [s.student_id, s]));
  const headers = ["학생", "제출", "객관식", "최종 점수", "상태", "채점"];

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-bold">제출 현황</h2>
      {students.length === 0 ? (
        <p>아직 반에 학생이 없어요.</p>
      ) : (
        <table className="block w-full text-left sm:table">
          <thead className="hidden sm:table-header-group">
            <tr className="border-b border-zinc-400">
              {headers.map((header) => (
                <th key={header} scope="col" className="py-2 pr-2">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="flex flex-col gap-2 sm:table-row-group">
            {students.map((student) => {
              const submission = byStudent.get(student.id);
              const graded = submission?.status === "graded";
              const cells = [
                `${student.student_no}번 ${student.display_name}`,
                submission ? "냄" : "안 냄",
                submission ? `${submission.auto_score}점` : "-",
                graded ? `${submission.total_score}점` : "-",
                !submission ? "미제출" : graded ? "채점 완료" : "채점 대기",
                submission ? (
                  <Link
                    key="grade"
                    href={`/teacher/submissions/${submission.id}`}
                    className="inline-flex min-h-11 items-center rounded-lg border border-zinc-400 px-3 font-semibold"
                  >
                    {hasEssay || !graded ? "채점하기" : "답 보기"}
                  </Link>
                ) : (
                  "-"
                ),
              ];
              return (
                <tr
                  key={student.id}
                  className="block rounded-lg border border-zinc-400 p-3 sm:table-row sm:border-0 sm:border-b sm:border-zinc-300"
                >
                  {cells.map((cell, index) => (
                    <td
                      key={headers[index]}
                      className="flex items-center justify-between gap-4 py-1 sm:table-cell sm:py-2 sm:pr-2"
                    >
                      <span className="shrink-0 text-sm sm:hidden">{headers[index]}</span>
                      <span className="min-w-0 break-words">{cell}</span>
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}

function AssignmentNotFound() {
  return (
    <>
      <h1 className="text-xl font-bold">과제를 찾을 수 없어요.</h1>
      <Link href="/teacher" className="self-start py-2 underline">
        ← 내 반 목록
      </Link>
    </>
  );
}
