import Link from "next/link";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { formatDueAt, isPastDue } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validators";
import { GradeForm } from "./grade-form";

// 정답 테이블은 과제 상세 화면에서만 읽는다. 여기서는 고른 답과 정오만 보여 준다.

type SubmissionRow = {
  id: string;
  assignment_id: string;
  auto_score: number;
  total_score: number | null;
  status: "submitted" | "graded";
  profiles: { student_no: number | null; display_name: string } | null;
  assignments: { title: string; due_at: string | null };
};

type Question = {
  id: string;
  order_no: number;
  type: "choice" | "essay";
  prompt: string;
  options: string[] | null;
  points: number;
};

type Answer = {
  question_id: string;
  response: string;
  is_correct: boolean | null;
  score: number | null;
  feedback: string | null;
};

export default function SubmissionPage({
  params,
}: PageProps<"/teacher/submissions/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <Suspense fallback={<p>잠시만 기다려 주세요.</p>}>
        {params.then(({ id }) => (
          <SubmissionDetail id={id} />
        ))}
      </Suspense>
    </main>
  );
}

async function SubmissionDetail({ id }: { id: string }) {
  const profile = await requireRole("teacher");
  if (!idSchema.safeParse(id).success) return <SubmissionNotFound />;

  const supabase = await createClient();
  const { data: submission, error } = await supabase
    .from("submissions")
    .select(
      "id, assignment_id, auto_score, total_score, status, profiles(student_no, display_name), assignments!inner(title, due_at, classes!inner(teacher_id))",
    )
    .eq("id", id)
    .eq("assignments.classes.teacher_id", profile.id)
    .maybeSingle<SubmissionRow>();
  if (error) throw new Error("제출을 불러오지 못했습니다.", { cause: error });
  if (!submission) return <SubmissionNotFound />;

  const [questionResult, answerResult] = await Promise.all([
    supabase
      .from("questions")
      .select("id, order_no, type, prompt, options, points")
      .eq("assignment_id", submission.assignment_id)
      .order("order_no")
      .returns<Question[]>(),
    supabase
      .from("answers")
      .select("question_id, response, is_correct, score, feedback")
      .eq("submission_id", submission.id)
      .returns<Answer[]>(),
  ]);
  if (questionResult.error || answerResult.error) {
    throw new Error("답을 불러오지 못했습니다.", {
      cause: questionResult.error ?? answerResult.error,
    });
  }
  const questions = questionResult.data;
  const answers = new Map(answerResult.data.map((a) => [a.question_id, a]));
  const items = questions.flatMap((question) => {
    const answer = answers.get(question.id);
    if (!answer) return [];
    return [
      {
        id: question.id,
        orderNo: question.order_no,
        type: question.type,
        prompt: question.prompt,
        points: question.points,
        response:
          question.type === "choice"
            ? `${answer.response}. ${question.options?.[Number(answer.response) - 1] ?? ""}`
            : answer.response,
        isCorrect: answer.is_correct,
        score: answer.score,
        feedback: answer.feedback ?? "",
      },
    ];
  });

  const { title, due_at: dueAt } = submission.assignments;
  const student = submission.profiles;
  const graded = submission.status === "graded";

  return (
    <>
      <Link
        href={`/teacher/assignments/${submission.assignment_id}`}
        className="self-start py-2 break-words underline"
      >
        ← {title}
      </Link>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold break-words">
          {student ? `${student.student_no}번 ${student.display_name}` : "우리 반이 아닌 학생"}
        </h1>
        <p>마감일: {formatDueAt(dueAt)}</p>
        <p>
          객관식 점수: {submission.auto_score}점 · 최종 점수:{" "}
          {graded ? `${submission.total_score}점` : "아직 없음"}
        </p>
        <p className="font-semibold">{graded ? "채점 완료" : "채점 대기"}</p>
      </div>

      {items.length === 0 || items.length < questions.length ? (
        <p role="alert" className="break-keep text-red-700 dark:text-red-400">
          답이 빠진 제출이라 채점할 수 없어요. 학생이 과제를 내는 중에 문제가 생긴 것
          같아요.
        </p>
      ) : (
        <GradeForm
          submissionId={submission.id}
          items={items}
          graded={graded}
          canGrade={dueAt === null || isPastDue(dueAt)}
        />
      )}
    </>
  );
}

function SubmissionNotFound() {
  return (
    <>
      <h1 className="text-xl font-bold">제출을 찾을 수 없어요.</h1>
      <Link href="/teacher" className="self-start py-2 underline">
        ← 내 반 목록
      </Link>
    </>
  );
}
