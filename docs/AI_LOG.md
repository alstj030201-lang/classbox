# AI 활용 기록

## 작업 메모 (시간순)
- [12/8 설치] Claude Code 설치 후 claude 명령어를 인식하지 못함 → 설치 경로(C:\Users\USER\.local\bin)가 PATH에 없어서였음 → 사용자 PATH에 추가해 해결
- [12/8 프로젝트 생성] npx 실행 시 PowerShell 실행 정책 오류 → 현재 사용자 범위에서 RemoteSigned로 변경해 해결
- [12/8 프로젝트 생성] create-next-app이 Next.js 16으로 설치되며 AGENTS.md가 자동 생성됨 → CLAUDE.md 첫 줄에 @AGENTS.md를 넣고, Next 16 변경점(proxy.ts, Cache Components)을 기술 스택에 직접 추가함
- [12/8 파일 생성] VS Code가 선택된 폴더 안에 새 파일을 만들어 .claude 구조가 중첩됨 → 잘못된 폴더를 지우고 루트를 선택한 상태에서 다시 생성
- [12/8 테스트] CLAUDE.md 인식 확인: 규칙 3가지(정답·점수 서버 처리, API 작성 순서, 초등학생 눈높이)를 정확히 요약함
- [12/8 테스트] 안내받은 /agents 명령이 현재 버전(v2.1.339)에서 제거되어 /list-agents로 대체함
- [12/8 훅 테스트] page.tsx에 주석 추가를 시켰는데 edit-log.md가 생기지 않음 → /hooks로 확인하니 훅은 정상 등록 → 원인은 Claude가 Edit 도구 대신 셸 명령으로 파일을 수정한 것 → Edit 도구를 쓰라고 명시해 다시 요청
→ Edit 도구로 다시 수정하자 .claude/logs/edit-log.md가 생성되어 훅 작동 확인
- [12/8 Supabase 연결] Claude Code가 server/client/admin 클라이언트와 proxy.ts를 Write 도구로 생성, 훅 ESLint 전부 통과. CLAUDE.md 규칙에 따라 따로 지시하지 않았는데도 security-reviewer를 자동 실행함 → "지금 고칠 문제 없음, 로그인 API에는 Cache-Control: private, no-store 필요" 보고. 리뷰어 요청대로 .env.local의 anon/service role 키가 바뀌지 않았는지 직접 확인함
원인: Vercel의 NEXT_PUBLIC_SUPABASE_URL 값 형식 오류 / 해결: URL을 https://...supabase.co 형식으로 고친 뒤 Build Cache 없이 Redeploy
- [12/9 로그인] Claude가 구현 전 계획(파일 목록, requireRole 방식, 캐시 방지, 오류 문구 통일, 반 코드 소문자 보정)을 먼저 제시 → 계획을 검토해 서비스 롤 키 미사용·DB 미변경을 확인한 뒤 승인
- [12/9 로그인 오류] 교사 로그인 시 "지금은 로그인할 수 없어요" → 서버 로그의 42501(권한 없음)을 Claude에게 분석시킴 → 원인: 스키마에 RLS 정책만 있고 GRANT가 없었음. 같은 분석에서 "학생도 자기를 담임으로 적어 반을 만들 수 있는" RLS 허점도 발견 → GRANT는 필요한 권한만(anon 제외), classes 정책에는 교사 역할 확인을 추가하도록 직접 범위를 정해 지시함
- [12/9 학생 계정] Claude가 계획 단계에서 "초기 비밀번호가 같으면 번호만 바꿔 친구 계정에 로그인 가능"이라는 위험을 먼저 알림 → 마감 시간을 고려해 이번엔 안내 문구로 처리하고, 학생별 비밀번호·비밀번호 변경은 개선 과제로 남기기로 직접 결정
- [12/9 학생 계정] 구현 후 security-reviewer 자동 검토: 높음·중간 없음, 낮음 2건(두 탭 동시 생성 시 정상 학생을 "실패"로 표시하는 문제, 계정 되돌리기 실패 시 추적 어려움)을 보완. 가짜 Supabase 서버로 시험한 뒤 실제 DB에서는 1~2번만 먼저 만들어 확인
- [12/9 과제 만들기] Claude가 계획 단계에서 CLAUDE.md 규칙 1("정답은 브라우저로 보내지 않음")과 요청("교사 화면에 정답 표시")의 충돌을 먼저 지적 → 규칙을 "학생에게는 절대 금지, 담임 교사 화면만 예외"로 직접 구체화해 CLAUDE.md를 고침
- [12/9 제출·채점] Claude가 "제출 즉시 정오가 보이면 마감 전에 답이 공유될 수 있다"는 위험을 알림 → 교실 경험을 바탕으로, 문항별 정오는 마감 후 공개하고 화면뿐 아니라 서버 조회에서도 막도록 직접 요구사항을 바꿈
- [12/9 서술형 채점] Claude가 요청과 다르게 ①마감 전 채점 저장 금지 ②총점을 answers에서 재계산하겠다고 이유와 함께 제안 → 타당하다고 판단해 승인. 그 설명을 듣고 "학생이 Supabase에 직접 요청하면 마감 전 정오를 볼 수 있지 않나"라는 의문이 생겨 보안 리뷰 항목에 직접 추가함