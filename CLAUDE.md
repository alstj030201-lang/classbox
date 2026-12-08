@AGENTS.md

# 우리반 과제함 (classbox)

초등 교사가 과제를 내고, 학생이 제출하면 객관식은 자동 채점, 서술형은 교사가 루브릭 점수와 피드백을 주는 웹앱.

## 기술 스택
- Next.js 16 (App Router, src/ 폴더, Cache Components 켜짐), TypeScript, Tailwind CSS
- 코드 작성 전 node_modules/next/dist/docs의 최신 문서를 확인하고, 미들웨어는 proxy.ts 방식을 따른다.
- Supabase (PostgreSQL, Auth, RLS), @supabase/ssr
- 입력 검증: zod
- 배포: Vercel

## 폴더 구조
- src/app/teacher/... 교사 화면
- src/app/student/... 학생 화면
- src/app/api/... 서버 API (모든 쓰기 작업은 여기서)
- src/lib/supabase/server.ts  로그인 사용자 권한(RLS)으로 동작하는 클라이언트
- src/lib/supabase/client.ts  브라우저용 클라이언트
- src/lib/supabase/admin.ts   service role 클라이언트 (서버 전용, API에서만 import)
- src/lib/validators.ts       zod 스키마 모음
- supabase/schema.sql         테이블과 RLS 정책 (DB 변경 시 함께 수정)

## 반드시 지킬 규칙
1. 정답(answer_keys)은 학생에게 가는 쿼리·응답·화면에 절대 넣지 않는다. 담임 교사의 과제 상세 화면만 예외로, 담임 확인 후에만 조회한다.
2. 점수(auto_score, score, total_score)는 클라이언트가 보낸 값을 믿지 않고 서버에서 계산한다. 채점은 서버 API에서만 한다.
3. SUPABASE_SERVICE_ROLE_KEY는 src/lib/supabase/admin.ts에서만 쓰고, 그 파일은 'server-only'를 import한다.
4. 모든 API는 (1) 로그인 확인 → (2) zod 검증 → (3) 역할·소유권 확인 → (4) DB 작업 순서로 작성한다.
5. 오류 응답은 { error: "한국어 안내 문장" } 형식과 알맞은 상태 코드(400/401/403/404/409/500)를 쓴다.
6. 화면 문구는 초등학생이 이해할 수 있는 쉬운 한국어로 쓴다.
7. 모바일(가로 375px)에서도 쓸 수 있게 만든다.

## 주의사항
- 실명, 전화번호 등 개인정보를 테스트 데이터로 쓰지 않는다. (학생1, 학생2 같은 가명 사용)
- .env.local은 커밋하지 않는다. 새 환경변수가 생기면 .env.example에 이름만 추가한다.
- 기능 하나가 끝나면 security-reviewer 서브에이전트로 검토한다.
- 큰 작업 전에는 무엇을 바꿀지 먼저 계획을 보여 주고 승인받는다.

## 명령어
- npm run dev    로컬 실행 (http://localhost:3000)
- npm run lint   린트 검사
- npm run build  배포 전 빌드 확인