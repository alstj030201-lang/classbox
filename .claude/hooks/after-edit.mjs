import { execSync } from "node:child_process";
import { appendFileSync, mkdirSync } from "node:fs";

let raw = "";
process.stdin.on("data", (chunk) => (raw += chunk));
process.stdin.on("end", () => {
  let file = "";
  try {
    file = JSON.parse(raw).tool_input?.file_path ?? "";
  } catch {}
  if (!file) process.exit(0);

  mkdirSync(".claude/logs", { recursive: true });
  const time = new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
  const log = (result) =>
    appendFileSync(".claude/logs/edit-log.md", `- ${time} | ${file} | ${result}\n`);

  if (!/\.(ts|tsx)$/.test(file)) {
    log("검사 대상 아님");
    process.exit(0);
  }
  try {
    execSync(`npx eslint "${file}"`, { stdio: "pipe" });
    log("ESLint 통과");
  } catch (e) {
    log("ESLint 오류 → Claude에게 전달");
    process.stderr.write(String(e.stdout ?? e.message));
    process.exit(2); // 2로 끝내면 오류 내용이 Claude Code에 전달됨
  }
});