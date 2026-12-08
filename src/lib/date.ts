// 서버(UTC)와 브라우저의 시간대가 달라도 마감일은 항상 한국 시간으로 다룬다.
const KOREA_OFFSET_MS = 9 * 60 * 60 * 1000;

// <input type="datetime-local"> 값("2026-12-10T18:00")을 시간대가 있는 값으로 바꾼다.
export function koreaInputToIso(value: string): string | null {
  return value ? `${value.slice(0, 16)}:00+09:00` : null;
}

// DB의 마감일을 <input type="datetime-local"> 값으로 바꾼다.
export function isoToKoreaInput(iso: string | null): string {
  if (!iso) return "";
  return new Date(new Date(iso).getTime() + KOREA_OFFSET_MS)
    .toISOString()
    .slice(0, 16);
}

export function formatDueAt(iso: string | null): string {
  if (!iso) return "마감일 없음";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}
