"use client";

import { useRouter } from "next/navigation";
import { useState, type SubmitEvent } from "react";

const inputClass =
  "h-12 w-full rounded-lg border border-zinc-400 bg-transparent px-3 text-base font-normal";

export function CreateClassForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError("");
    setMessage("");
    setPending(true);

    try {
      const response = await fetch("/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      const result = await response.json();
      if (response.ok) {
        form.reset();
        setMessage("반을 만들었어요.");
        router.refresh();
      } else {
        setError(result.error);
      }
    } catch {
      setError("인터넷 연결을 확인하고 다시 해 주세요.");
    }
    setPending(false);
  }

  return (
    <form method="post" onSubmit={handleSubmit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 font-medium">
        반 이름
        <input
          name="name"
          required
          maxLength={50}
          placeholder="예: 5학년 1반"
          autoComplete="off"
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1 font-medium">
        반 코드
        <input
          name="code"
          required
          minLength={4}
          maxLength={12}
          placeholder="예: happy51"
          autoCapitalize="none"
          autoComplete="off"
          aria-describedby="code-help"
          className={inputClass}
        />
      </label>
      <p id="code-help" className="text-sm">
        영어 소문자와 숫자로 4~12글자를 써 주세요. 학생이 로그인할 때 써요.
      </p>
      <button
        type="submit"
        disabled={pending}
        className="h-12 rounded-lg bg-blue-700 text-base font-semibold text-white disabled:opacity-60"
      >
        {pending ? "만드는 중이에요..." : "반 만들기"}
      </button>
      <p role="alert" className="text-red-700 dark:text-red-400">
        {error}
      </p>
      <p role="status">{message}</p>
    </form>
  );
}
