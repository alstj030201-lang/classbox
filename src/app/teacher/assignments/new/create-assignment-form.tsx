"use client";

import { useRouter } from "next/navigation";
import { useState, type SubmitEvent } from "react";
import { koreaInputToIso } from "@/lib/date";

const MAX_QUESTIONS = 30;
const MIN_OPTIONS = 2;
const MAX_OPTIONS = 5;

const inputClass =
  "w-full rounded-lg border border-zinc-400 bg-transparent px-3 py-2 text-base font-normal";
const smallButtonClass =
  "min-h-11 rounded-lg border border-zinc-400 px-4 font-semibold disabled:opacity-60";

type Question = {
  key: number;
  type: "choice" | "essay";
  prompt: string;
  points: string;
  options: string[];
  answer: number; // 정답 보기 번호. 0이면 아직 고르지 않음
};

function newQuestion(key: number, type: Question["type"]): Question {
  return { key, type, prompt: "", points: "10", options: ["", ""], answer: 0 };
}

export function CreateAssignmentForm({ classId }: { classId: string }) {
  const router = useRouter();
  const [questions, setQuestions] = useState<Question[]>([newQuestion(1, "choice")]);
  const [nextKey, setNextKey] = useState(2);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const totalPoints = questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0);

  function addQuestion(type: Question["type"]) {
    setQuestions((list) => [...list, newQuestion(nextKey, type)]);
    setNextKey((key) => key + 1);
  }

  function updateQuestion(key: number, changes: Partial<Question>) {
    setQuestions((list) =>
      list.map((q) => (q.key === key ? { ...q, ...changes } : q)),
    );
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setError("");
    setPending(true);

    try {
      const response = await fetch("/api/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId,
          title: values.get("title"),
          description: values.get("description"),
          dueAt: koreaInputToIso(String(values.get("dueAt") ?? "")),
          questions: questions.map((q) => ({
            type: q.type,
            prompt: q.prompt,
            points: Number(q.points),
            ...(q.type === "choice" && { options: q.options, answer: q.answer }),
          })),
        }),
      });
      const result = await response.json();
      if (response.ok) {
        // Next.js는 떠난 화면을 숨겨 두었다가 다시 보여 주므로, 다음 과제를 위해 비워 둔다.
        form.reset();
        setQuestions([newQuestion(nextKey, "choice")]);
        setNextKey((key) => key + 1);
        setPending(false);
        router.replace(`/teacher/assignments/${result.id}`);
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
      <label className="flex flex-col gap-1 font-medium">
        제목
        <input name="title" required maxLength={100} autoComplete="off" className={inputClass} />
      </label>
      <label className="flex flex-col gap-1 font-medium">
        설명 (안 써도 돼요)
        <textarea name="description" rows={3} maxLength={2000} className={inputClass} />
      </label>
      <label className="flex flex-col gap-1 font-medium">
        마감일 (한국 시간, 안 정해도 돼요)
        <input name="dueAt" type="datetime-local" className={inputClass} />
      </label>

      <p className="rounded-lg border border-amber-500 p-3 text-sm break-keep">
        문항과 정답은 만든 뒤에 고칠 수 없어요. 만들기 전에 한 번 더 확인해 주세요.
      </p>

      {questions.map((question, index) => (
        <QuestionFields
          key={question.key}
          number={index + 1}
          question={question}
          canRemove={questions.length > 1}
          onChange={(changes) => updateQuestion(question.key, changes)}
          onRemove={() =>
            setQuestions((list) => list.filter((q) => q.key !== question.key))
          }
        />
      ))}

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={questions.length >= MAX_QUESTIONS}
          onClick={() => addQuestion("choice")}
          className={smallButtonClass}
        >
          + 객관식
        </button>
        <button
          type="button"
          disabled={questions.length >= MAX_QUESTIONS}
          onClick={() => addQuestion("essay")}
          className={smallButtonClass}
        >
          + 서술형
        </button>
      </div>

      <p className="font-semibold">
        문항 {questions.length}개, 모두 {totalPoints}점
      </p>
      <p role="alert" className="text-red-700 dark:text-red-400">
        {error}
      </p>
      <button
        type="submit"
        disabled={pending}
        className="h-12 rounded-lg bg-blue-700 text-base font-semibold text-white disabled:opacity-60"
      >
        {pending ? "만드는 중이에요..." : "과제 만들기"}
      </button>
    </form>
  );
}

function QuestionFields({
  number,
  question,
  canRemove,
  onChange,
  onRemove,
}: {
  number: number;
  question: Question;
  canRemove: boolean;
  onChange: (changes: Partial<Question>) => void;
  onRemove: () => void;
}) {
  const { key, type, options, answer } = question;

  function removeOption(index: number) {
    const removed = index + 1;
    onChange({
      options: options.filter((_, i) => i !== index),
      // 정답 보기를 지우면 다시 고르게 하고, 앞의 보기를 지우면 번호를 당긴다.
      answer: answer === removed ? 0 : answer > removed ? answer - 1 : answer,
    });
  }

  return (
    <fieldset className="flex min-w-0 flex-col gap-4 rounded-lg border border-zinc-400 p-4">
      <legend className="px-2 font-bold">
        {number}번 문항 ({type === "choice" ? "객관식" : "서술형"})
      </legend>

      <label className="flex flex-col gap-1 font-medium">
        질문
        <textarea
          required
          rows={2}
          maxLength={1000}
          value={question.prompt}
          onChange={(event) => onChange({ prompt: event.target.value })}
          className={inputClass}
        />
      </label>

      {type === "choice" && (
        <div className="flex flex-col gap-2">
          <p className="font-medium">보기 (정답인 보기의 동그라미를 눌러 주세요)</p>
          {options.map((option, index) => (
            <div key={index} className="flex items-center gap-2">
              <input
                type="radio"
                required
                name={`answer-${key}`}
                checked={answer === index + 1}
                onChange={() => onChange({ answer: index + 1 })}
                aria-label={`${index + 1}번 보기가 정답`}
                className="size-6 shrink-0"
              />
              <input
                required
                maxLength={200}
                value={option}
                onChange={(event) =>
                  onChange({
                    options: options.map((o, i) => (i === index ? event.target.value : o)),
                  })
                }
                aria-label={`${index + 1}번 보기`}
                placeholder={`${index + 1}번 보기`}
                autoComplete="off"
                className={`${inputClass} min-w-0`}
              />
              {options.length > MIN_OPTIONS && (
                <button
                  type="button"
                  onClick={() => removeOption(index)}
                  aria-label={`${index + 1}번 보기 지우기`}
                  className="size-11 shrink-0 rounded-lg border border-zinc-400"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
          {options.length < MAX_OPTIONS && (
            <button
              type="button"
              onClick={() => onChange({ options: [...options, ""] })}
              className={`${smallButtonClass} self-start`}
            >
              + 보기
            </button>
          )}
        </div>
      )}

      <div className="flex items-end justify-between gap-4">
        <label className="flex w-24 flex-col gap-1 font-medium">
          배점
          <input
            type="number"
            required
            min={1}
            max={100}
            value={question.points}
            onChange={(event) => onChange({ points: event.target.value })}
            className={inputClass}
          />
        </label>
        {canRemove && (
          <button type="button" onClick={onRemove} className={smallButtonClass}>
            문항 지우기
          </button>
        )}
      </div>
    </fieldset>
  );
}
