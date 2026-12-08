import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-10">
      <div className="text-center">
        <h1 className="text-2xl font-bold">우리반 과제함</h1>
        <p className="mt-2">선생님인지 학생인지 고르고 들어가세요.</p>
      </div>
      <LoginForm />
    </main>
  );
}
