"use client";

import { useState, type ComponentProps, type SubmitEvent } from "react";

type Tab = "teacher" | "student";

const tabs: { id: Tab; label: string }[] = [
  { id: "teacher", label: "선생님" },
  { id: "student", label: "학생" },
];

function Field({ label, ...props }: { label: string } & ComponentProps<"input">) {
  return (
    <label className="flex flex-col gap-1 font-medium">
      {label}
      <input
        required
        className="h-12 w-full rounded-lg border border-zinc-400 bg-transparent px-3 text-base font-normal"
        {...props}
      />
    </label>
  );
}

export function LoginForm() {
  const [tab, setTab] = useState<Tab>("student");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setError("");
    setPending(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: tab, ...values }),
      });
      const result = await response.json();
      if (response.ok) {
        // 앞사람이 보던 화면이 남지 않도록 페이지를 새로 불러온다.
        window.location.replace(result.redirectTo);
        return;
      }
      setError(result.error);
    } catch {
      setError("인터넷 연결을 확인하고 다시 해 주세요.");
    }
    setPending(false);
  }

  return (
    <div className="flex flex-col gap-6">
      <div role="tablist" aria-label="누가 로그인하나요?" className="grid grid-cols-2 gap-2">
        {tabs.map(({ id, label }) => (
          <button
            key={id}
            id={`tab-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls="login-panel"
            disabled={pending}
            onClick={() => {
              setTab(id);
              setError("");
            }}
            className={`h-12 rounded-lg border text-base font-semibold ${
              tab === id
                ? "border-blue-700 bg-blue-700 text-white"
                : "border-zinc-400"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* method="post": 화면 준비 전에 눌러도 비밀번호가 주소창에 남지 않는다. */}
      <form
        key={tab}
        id="login-panel"
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        method="post"
        onSubmit={handleSubmit}
        className="flex flex-col gap-4"
      >
        {tab === "teacher" ? (
          <Field label="이메일" name="email" type="email" autoComplete="username" />
        ) : (
          <>
            <Field
              label="반 코드"
              name="classCode"
              placeholder="선생님이 알려 준 코드"
              autoCapitalize="none"
              autoComplete="off"
              maxLength={12}
            />
            <Field
              label="번호"
              name="studentNo"
              placeholder="내 번호 (예: 3)"
              inputMode="numeric"
              autoComplete="off"
              maxLength={2}
            />
          </>
        )}
        <Field
          label="비밀번호"
          name="password"
          type="password"
          autoComplete="current-password"
        />

        <p role="alert" className="min-h-6 text-red-700 dark:text-red-400">
          {error}
        </p>

        <button
          type="submit"
          disabled={pending}
          className="h-12 rounded-lg bg-blue-700 text-base font-semibold text-white disabled:opacity-60"
        >
          {pending ? "들어가는 중이에요..." : "들어가기"}
        </button>
      </form>
    </div>
  );
}
