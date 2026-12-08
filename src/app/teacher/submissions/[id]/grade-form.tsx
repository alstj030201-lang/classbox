"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useState, type SubmitEvent } from "react";

const inputClass =
  "rounded-lg border border-zinc-400 bg-transparent px-3 py-2 text-base font-normal disabled:opacity-60";

type Item = {
  id: string;
  orderNo: number;
  type: "choice" | "essay";
  prompt: string;
  points: number;
  response: string;
  isCorrect: boolean | null;
  score: number | null;
  feedback: string;
};

export function GradeForm({
  submissionId,
  items,
  graded,
  canGrade,
}: {
  submissionId: string;
  items: Item[];
  graded: boolean;
  canGrade: boolean; // 마감 전에는 볼 수만 있다.
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [dirty, setDirty] = useState(false);
  const essays = items.filter((item) => item.type === "essay");

  // Next.js는 떠난 화면을 숨겨 두었다가 다시 보여 주므로, 떠날 때 지난 안내 문구를 지운다.
  // 쓰던 점수와 피드백은 남기고 "저장하지 않은 내용"이라고 알려 준다.
  useLayoutEffect(() => {
    return () => {
      setMessage("");
      setError("");
    };
  }, []);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setError("");
    setMessage("");
    setDirty(false);
    setPending(true);

    try {
      const response = await fetch(`/api/submissions/${submissionId}/grade`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          grades: essays.map(({ id }) => {
            const score = String(values.get(`score-${id}`) ?? "");
            return {
              questionId: id,
              score: score === "" ? null : Number(score),
              feedback: values.get(`feedback-${id}`) ?? "",
            };
          }),
        }),
      });
      const result = await response.json();
      if (response.ok) {
        setMessage(
          result.status === "graded"
            ? "저장했어요. 채점이 끝났어요."
            : "저장했어요. 아직 점수를 쓰지 않은 문항이 있어요.",
        );
      } else {
        setError(result.error);
        setDirty(true);
      }
      // 실패해도 일부가 저장됐을 수 있으므로 상태를 새로 불러온다.
      router.refresh();
    } catch {
      setError("인터넷 연결을 확인하고 다시 해 주세요.");
      setDirty(true);
    }
    setPending(false);
  }

  return (
    <form
      method="post"
      onSubmit={handleSubmit}
      onChange={() => {
        setMessage("");
        setDirty(true);
      }}
      className="flex flex-col gap-4"
    >
      {items.map((item) => (
        <section
          key={item.id}
          aria-label={`${item.orderNo}번 문항`}
          className="flex flex-col gap-3 rounded-lg border border-zinc-400 p-4"
        >
          <p className="text-sm">
            {item.orderNo}번 · {item.type === "choice" ? "객관식" : "서술형"} · {item.points}점
          </p>
          <p className="font-semibold break-words whitespace-pre-wrap">{item.prompt}</p>
          <p className="break-words whitespace-pre-wrap">학생 답: {item.response}</p>

          {item.type === "choice" ? (
            <p
              className={`font-bold ${
                item.isCorrect
                  ? "text-green-700 dark:text-green-400"
                  : "text-red-700 dark:text-red-400"
              }`}
            >
              {item.isCorrect ? "맞음" : "틀림"} ({item.score ?? 0}점)
            </p>
          ) : (
            <>
              <label className="flex items-center gap-2 font-medium">
                점수
                {/* key: 다른 기기에서 저장한 값이 오면 입력칸도 그 값으로 바꾼다. */}
                <input
                  key={item.score}
                  name={`score-${item.id}`}
                  type="number"
                  min={0}
                  max={item.points}
                  step={1}
                  defaultValue={item.score ?? ""}
                  disabled={!canGrade}
                  className={`${inputClass} w-24`}
                />
                / {item.points}점
              </label>
              <label className="flex flex-col gap-1 font-medium">
                피드백 (안 써도 돼요)
                <textarea
                  key={item.feedback}
                  name={`feedback-${item.id}`}
                  rows={3}
                  maxLength={1000}
                  defaultValue={item.feedback}
                  disabled={!canGrade}
                  className={`${inputClass} w-full`}
                />
              </label>
            </>
          )}
        </section>
      ))}

      <p role="alert" className="text-red-700 dark:text-red-400">
        {error}
      </p>
      <p role="status">{dirty ? "저장하지 않은 내용이 있어요." : message}</p>
      {!canGrade ? (
        <p className="font-semibold">마감이 지난 뒤에 채점할 수 있어요.</p>
      ) : (
        (essays.length > 0 || !graded) && (
          <button
            type="submit"
            disabled={pending}
            className="h-12 rounded-lg bg-blue-700 text-base font-semibold text-white disabled:opacity-60"
          >
            {pending
              ? "저장하는 중이에요..."
              : essays.length > 0
                ? "채점 저장하기"
                : "점수 확정하기"}
          </button>
        )
      )}
    </form>
  );
}
