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

// 마감이 지났는지 서버 시계로 확인한다. 마감일이 없으면 지나지 않은 것으로 본다.
// 마감 시각이 되는 순간부터 지난 것이다. (schema.sql의 "학생: 내 답 조회"와 같은 기준)
export function isPastDue(iso: string | null): boolean {
  return iso !== null && new Date(iso).getTime() <= Date.now();
}

export function formatDueAt(iso: string | null): string {
  if (!iso) return "마감일 없음";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}
