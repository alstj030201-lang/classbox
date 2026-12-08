"use client";

import { useRouter } from "next/navigation";
import { useState, type SubmitEvent } from "react";

const inputClass =
  "h-12 w-full rounded-lg border border-zinc-400 bg-transparent px-3 text-base font-normal";

type Result = { created: number; skipped: number; failed: number[] };

export function CreateStudentsForm({ classId }: { classId: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setError("");
    setResult(null);
    setPending(true);

    try {
      const response = await fetch(`/api/classes/${classId}/students`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startNo: Number(values.get("startNo")),
          endNo: Number(values.get("endNo")),
          password: values.get("password"),
        }),
      });
      const body = await response.json();
      if (response.ok) {
        form.reset();
        setShowPassword(false);
        setResult(body);
        router.refresh();
      } else {
        setError(body.error);
      }
    } catch {
      setError("인터넷 연결을 확인하고 다시 해 주세요.");
    }
    setPending(false);
  }

  return (
    <form method="post" onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 font-medium">
          시작 번호
          <input
            name="startNo"
            required
            inputMode="numeric"
            maxLength={2}
            placeholder="예: 1"
            autoComplete="off"
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1 font-medium">
          끝 번호
          <input
            name="endNo"
            required
            inputMode="numeric"
            maxLength={2}
            placeholder="예: 25"
            autoComplete="off"
            className={inputClass}
          />
        </label>
      </div>
      <label className="flex flex-col gap-1 font-medium">
        처음 비밀번호
        <input
          name="password"
          type={showPassword ? "text" : "password"}
          required
          minLength={6}
          maxLength={72}
          autoComplete="new-password"
          aria-describedby="password-help"
          className={inputClass}
        />
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={showPassword}
          onChange={(event) => setShowPassword(event.target.checked)}
          className="size-5"
        />
        비밀번호 보기
      </label>
      <p
        id="password-help"
        className="rounded-lg border border-amber-500 p-3 text-sm break-keep"
      >
        6글자보다 길거나 같게 써 주세요. 한 번에 만든 학생은 비밀번호가 모두
        같아서, 번호만 바꾸면 친구 계정으로 들어갈 수 있어요. 번호를 나누어 서로
        다른 비밀번호로 만들면 더 안전해요.
      </p>
      <button
        type="submit"
        disabled={pending}
        className="h-12 rounded-lg bg-blue-700 text-base font-semibold text-white disabled:opacity-60"
      >
        {pending ? "만드는 중이에요. 잠시만요..." : "학생 계정 만들기"}
      </button>
      <p role="alert" className="text-red-700 dark:text-red-400">
        {error}
      </p>
      <div role="status">
        {result && (
          <>
            <p>
              {result.created}명을 만들었어요. 이미 있는 {result.skipped}명은
              건너뛰었어요.
            </p>
            {result.failed.length > 0 && (
              <p className="text-red-700 dark:text-red-400">
                만들지 못한 번호: {result.failed.join(", ")}번. 화면을 새로 고쳐 학생
                목록에 있는지 먼저 봐 주세요. 없으면 그 번호만 다시 만들어 주세요.
              </p>
            )}
          </>
        )}
      </div>
    </form>
  );
}
