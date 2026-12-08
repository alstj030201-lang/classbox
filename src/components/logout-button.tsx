"use client";

import { useState } from "react";

export function LogoutButton() {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function handleClick() {
    setError("");
    setPending(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      const result = await response.json();
      if (response.ok) {
        // 다음 사람에게 내 화면이 보이지 않도록 페이지를 새로 불러온다.
        window.location.replace(result.redirectTo);
        return;
      }
      setError(result.error);
    } catch {
      setError("인터넷 연결을 확인하고 다시 눌러 주세요.");
    }
    setPending(false);
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={pending}
        className="h-12 rounded-lg border border-zinc-400 px-6 text-base font-semibold disabled:opacity-60"
      >
        {pending ? "나가는 중이에요..." : "로그아웃"}
      </button>
      <p role="alert" className="text-red-700 dark:text-red-400">
        {error}
      </p>
    </div>
  );
}
