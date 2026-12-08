"use client";

import { useRouter } from "next/navigation";
import { useState, type SubmitEvent } from "react";
import { isoToKoreaInput, koreaInputToIso } from "@/lib/date";

const inputClass =
  "w-full rounded-lg border border-zinc-400 bg-transparent px-3 py-2 text-base font-normal";
const buttonClass =
  "min-h-12 rounded-lg border border-zinc-400 px-6 font-semibold disabled:opacity-60";

type Props = {
  id: string;
  title: string;
  description: string;
  dueAt: string | null;
  submissionCount: number;
};

export function AssignmentActions({
  id,
  title,
  description,
  dueAt,
  submissionCount,
}: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  // 성공하면 응답을, 실패하면 안내 문구를 보여 주고 null을 돌려준다.
  async function send(init: RequestInit): Promise<{ classId?: string } | null> {
    setError("");
    setPending(true);
    try {
      const response = await fetch(`/api/assignments/${id}`, init);
      const result = await response.json();
      if (response.ok) return result;
      setError(result.error);
    } catch {
      setError("인터넷 연결을 확인하고 다시 해 주세요.");
    }
    setPending(false);
    return null;
  }

  async function handleSave(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const result = await send({
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: values.get("title"),
        description: values.get("description"),
        dueAt: koreaInputToIso(String(values.get("dueAt") ?? "")),
      }),
    });
    if (!result) return;
    setPending(false);
    setEditing(false);
    router.refresh();
  }

  async function handleDelete() {
    const warning =
      submissionCount > 0
        ? `학생 ${submissionCount}명이 낸 과제와 점수도 함께 지워져요.\n`
        : "";
    if (!window.confirm(`"${title}" 과제를 지울까요?\n${warning}지우면 되돌릴 수 없어요.`)) {
      return;
    }
    const result = await send({ method: "DELETE" });
    if (result) router.replace(`/teacher/classes/${result.classId}`);
  }

  return (
    <div className="flex flex-col gap-4">
      {editing ? (
        <form
          method="post"
          onSubmit={handleSave}
          className="flex flex-col gap-4 rounded-lg border border-zinc-400 p-4"
        >
          <label className="flex flex-col gap-1 font-medium">
            제목
            <input
              name="title"
              required
              maxLength={100}
              defaultValue={title}
              autoComplete="off"
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1 font-medium">
            설명 (안 써도 돼요)
            <textarea
              name="description"
              rows={3}
              maxLength={2000}
              defaultValue={description}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1 font-medium">
            마감일 (한국 시간, 안 정해도 돼요)
            <input
              name="dueAt"
              type="datetime-local"
              defaultValue={isoToKoreaInput(dueAt)}
              className={inputClass}
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setEditing(false);
                setError("");
              }}
              className={buttonClass}
            >
              그만두기
            </button>
            <button
              type="submit"
              disabled={pending}
              className="min-h-12 rounded-lg bg-blue-700 px-6 font-semibold text-white disabled:opacity-60"
            >
              {pending ? "저장 중..." : "저장하기"}
            </button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => setEditing(true)}
            className={buttonClass}
          >
            고치기
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={handleDelete}
            className="min-h-12 rounded-lg border border-red-700 px-6 font-semibold text-red-700 disabled:opacity-60 dark:border-red-400 dark:text-red-400"
          >
            {pending ? "지우는 중..." : "지우기"}
          </button>
        </div>
      )}
      <p role="alert" className="text-red-700 dark:text-red-400">
        {error}
      </p>
    </div>
  );
}
