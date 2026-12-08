"use client";

import { useRouter } from "next/navigation";
import { useState, type SubmitEvent } from "react";

type Question = {
  id: string;
  orderNo: number;
  type: "choice" | "essay";
  prompt: string;
  options: string[];
  points: number;
};

export function SubmitForm({
  assignmentId,
  questions,
}: {
  assignmentId: string;
  questions: Question[];
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    if (!window.confirm("과제를 낼까요?\n한 번 내면 고칠 수 없어요.")) return;
    setError("");
    setPending(true);

    try {
      const response = await fetch(`/api/assignments/${assignmentId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers: questions.map((question) => ({
            questionId: question.id,
            response: values.get(question.id) ?? "",
          })),
        }),
      });
      const result = await response.json();
      // 409: 다른 창에서 이미 낸 경우. 새로 불러오면 결과 화면으로 바뀐다.
      if (response.ok || response.status === 409) {
        router.refresh();
        return;
      }
      setError(result.error);
    } catch {
      setError("인터넷 연결을 확인하고 다시 해 주세요.");
    }
    setPending(false);
  }

  return (
    <form method="post" onSubmit={handleSubmit} className="flex flex-col gap-6">
      {questions.map((question) => (
        <fieldset
          key={question.id}
          className="flex min-w-0 flex-col gap-3 rounded-lg border border-zinc-400 p-4"
        >
          <legend className="px-2 font-bold">
            {question.orderNo}번 ({question.points}점)
          </legend>
          <p
            id={`prompt-${question.id}`}
            className="font-semibold break-words whitespace-pre-wrap"
          >
            {question.prompt}
          </p>
          {question.type === "choice" ? (
            question.options.map((option, index) => (
              <label
                key={index}
                className="flex min-h-12 items-center gap-3 rounded-lg border border-zinc-400 px-3 py-2"
              >
                <input
                  type="radio"
                  name={question.id}
                  value={index + 1}
                  required
                  className="size-6 shrink-0"
                />
                <span className="min-w-0 break-words">
                  {index + 1}. {option}
                </span>
              </label>
            ))
          ) : (
            <textarea
              name={question.id}
              required
              rows={6}
              maxLength={3000}
              aria-labelledby={`prompt-${question.id}`}
              placeholder="여기에 답을 써 주세요."
              className="w-full rounded-lg border border-zinc-400 bg-transparent px-3 py-2 text-base"
            />
          )}
        </fieldset>
      ))}
      <p role="alert" className="text-red-700 dark:text-red-400">
        {error}
      </p>
      <button
        type="submit"
        disabled={pending}
        className="h-12 rounded-lg bg-blue-700 text-base font-semibold text-white disabled:opacity-60"
      >
        {pending ? "내는 중이에요..." : "과제 내기"}
      </button>
    </form>
  );
}
