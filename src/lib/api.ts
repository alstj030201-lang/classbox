import "server-only";

// 사용자 정보가 담긴 응답이 저장돼 다른 사람에게 가지 않게 한다.
const headers = { "Cache-Control": "private, no-store" };

export function ok(data: unknown, status = 200) {
  return Response.json(data, { status, headers });
}

export function fail(error: string, status: number) {
  return Response.json({ error }, { status, headers });
}

// JSON 요청만 읽는다. 다른 사이트의 폼이 보낸 요청이나 잘못된 JSON이면 null.
export async function readJson(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.split(";")[0].trim().toLowerCase() !== "application/json") {
    return null;
  }
  return request.json().catch(() => null);
}

// 예상하지 못한 오류도 정해진 형식으로 응답한다.
export async function guard(run: () => Promise<Response>) {
  try {
    return await run();
  } catch (error) {
    console.error("API 오류:", error instanceof Error ? error.message : "알 수 없음");
    return fail("문제가 생겼어요. 잠시 뒤에 다시 해 주세요.", 500);
  }
}
