import Link from "next/link";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { formatDueAt, isPastDue } from "@/lib/date";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validators";
import { SubmitForm } from "./submit-form";

// 학생 화면에서는 정답 테이블을 절대 조회하지 않는다.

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
  auto_score: number;
  total_score: number | null;
  status: "submitted" | "graded";
};

type Answer = {
  question_id: string;
  response: string;
  is_correct: boolean | null;
  score: number | null;
  feedback: string | null;
};

export default function StudentAssignmentPage({
  params,
}: PageProps<"/student/assignments/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <Link href="/student" className="self-start py-2 underline">
        ← 과제 목록
      </Link>
      <Suspense fallback={<p>잠시만 기다려 주세요.</p>}>
        {params.then(({ id }) => (
          <AssignmentContent id={id} />
        ))}
      </Suspense>
    </main>
  );
}

async function AssignmentContent({ id }: { id: string }) {
  const profile = await requireRole("student");
  if (!idSchema.safeParse(id).success) return <AssignmentNotFound />;

  // RLS가 우리 반 과제만 보여 준다.
  const supabase = await createClient();
  const { data: assignment, error } = await supabase
    .from("assignments")
    .select("id, title, description, due_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("과제를 불러오지 못했습니다.", { cause: error });
  if (!assignment) return <AssignmentNotFound />;

  const [submissionResult, questionResult] = await Promise.all([
    supabase
      .from("submissions")
      .select("id, auto_score, total_score, status")
      .eq("assignment_id", assignment.id)
      .eq("student_id", profile.id)
      .maybeSingle<Submission>(),
    supabase
      .from("questions")
      .select("id, order_no, type, prompt, options, points")
      .eq("assignment_id", assignment.id)
      .order("order_no")
      .returns<Question[]>(),
  ]);
  if (submissionResult.error || questionResult.error) {
    throw new Error("과제 내용을 불러오지 못했습니다.", {
      cause: submissionResult.error ?? questionResult.error,
    });
  }
  const submission = submissionResult.data;
  const questions = questionResult.data;
  const pastDue = isPastDue(assignment.due_at);

  // 문항별 결과는 마감이 지났거나 마감일이 없을 때만 읽는다. DB 정책도 같은 조건으로 막는다.
  let answers: Answer[] | null = null;
  if (submission && (assignment.due_at === null || pastDue)) {
    const { data, error: answerError } = await supabase
      .from("answers")
      .select("question_id, response, is_correct, score, feedback")
      .eq("submission_id", submission.id)
      .returns<Answer[]>();
    if (answerError) {
      throw new Error("결과를 불러오지 못했습니다.", { cause: answerError });
    }
    answers = data;
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold break-words">{assignment.title}</h1>
        <p>마감일: {formatDueAt(assignment.due_at)}</p>
        {assignment.description && (
          <p className="break-words whitespace-pre-wrap">{assignment.description}</p>
        )}
      </div>

      {submission ? (
        <>
          <SubmissionSummary
            submission={submission}
            questions={questions}
            showTotal={answers !== null}
          />
          {answers?.length === 0 ? (
            // 마감 직후 서버와 DB의 시계가 조금 다르면 잠깐 비어 있을 수 있다.
            <p className="break-keep">
              아직 결과를 볼 수 없어요. 잠시 뒤에 새로 고쳐 주세요. 계속 안 보이면
              선생님께 말씀드려 주세요.
            </p>
          ) : answers ? (
            <Results questions={questions} answers={answers} status={submission.status} />
          ) : (
            <p className="break-keep">
              문항마다 맞았는지 틀렸는지는 마감이 지난 뒤에 볼 수 있어요.
            </p>
          )}
        </>
      ) : pastDue ? (
        <p className="font-semibold">마감이 지나서 낼 수 없어요.</p>
      ) : questions.length === 0 ? (
        <p className="font-semibold">
          과제에 문제가 있어요. 선생님께 말씀드려 주세요.
        </p>
      ) : (
        <SubmitForm
          assignmentId={assignment.id}
          questions={questions.map(({ id, order_no, type, prompt, options, points }) => ({
            id,
            orderNo: order_no,
            type,
            prompt,
            options: options ?? [],
            points,
          }))}
        />
      )}
    </>
  );
}

function SubmissionSummary({
  submission,
  questions,
  showTotal,
}: {
  submission: Submission;
  questions: Question[];
  showTotal: boolean; // 마감 전에는 객관식 점수만 보여 준다.
}) {
  const sum = (list: Question[]) => list.reduce((total, q) => total + q.points, 0);
  const choices = questions.filter((q) => q.type === "choice");
  const hasEssay = choices.length < questions.length;

  return (
    <div className="flex flex-col gap-1 rounded-lg border border-blue-700 p-4">
      <p className="text-xl font-bold">제출 완료</p>
      {choices.length > 0 && (
        <p>
          객관식 점수: {submission.auto_score}점 / {sum(choices)}점
        </p>
      )}
      {hasEssay &&
        (submission.status !== "graded" ? (
          <p>서술형은 선생님이 확인 중이에요.</p>
        ) : showTotal ? (
          <p>
            모두 더한 점수: {submission.total_score ?? 0}점 / {sum(questions)}점
          </p>
        ) : (
          <p>서술형 점수는 마감이 지난 뒤에 볼 수 있어요.</p>
        ))}
    </div>
  );
}

function Results({
  questions,
  answers,
  status,
}: {
  questions: Question[];
  answers: Answer[];
  status: Submission["status"];
}) {
  const byQuestion = new Map(answers.map((answer) => [answer.question_id, answer]));

  return (
    <ol className="flex flex-col gap-4">
      {questions.map((question) => {
        const answer = byQuestion.get(question.id);
        return (
          <li
            key={question.id}
            className="flex flex-col gap-2 rounded-lg border border-zinc-400 p-4"
          >
            <p className="text-sm">
              {question.order_no}번 · {question.points}점
            </p>
            <p className="font-semibold break-words whitespace-pre-wrap">
              {question.prompt}
            </p>
            {!answer ? (
              <p>답을 찾을 수 없어요. 선생님께 말씀드려 주세요.</p>
            ) : question.type === "choice" ? (
              <>
                <p className="break-words">
                  내가 고른 답: {answer.response}.{" "}
                  {question.options?.[Number(answer.response) - 1]}
                </p>
                <p
                  className={`font-bold ${
                    answer.is_correct
                      ? "text-green-700 dark:text-green-400"
                      : "text-red-700 dark:text-red-400"
                  }`}
                >
                  {answer.is_correct ? "맞았어요" : "틀렸어요"} ({answer.score ?? 0}점)
                </p>
              </>
            ) : (
              <>
                <p className="break-words whitespace-pre-wrap">
                  내가 쓴 답: {answer.response}
                </p>
                {status === "graded" ? (
                  <>
                    <p className="font-bold">점수: {answer.score ?? 0}점</p>
                    {answer.feedback && (
                      <p className="break-words whitespace-pre-wrap">
                        선생님 말씀: {answer.feedback}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="font-bold">선생님이 확인 중이에요</p>
                )}
              </>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function AssignmentNotFound() {
  return <h1 className="text-xl font-bold">과제를 찾을 수 없어요.</h1>;
}
