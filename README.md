# 우리반 과제함 (classbox)

초등 교사가 과제를 내고 학생이 제출하면, 객관식은 자동으로 채점하고 서술형은 교사가 점수와 피드백을 주는 웹앱입니다.

**배포 주소:** https://classbox-weld.vercel.app

## 테스트 계정

| 역할 | 로그인 정보 | 비밀번호 |
|---|---|---|
| 교사 | 이메일 `teacher@example.com` | 답안지 참고 |
| 학생 | 반 코드 `demo`, 번호 `1` 또는 `2` | 답안지 참고 |

로그인 화면에서 "선생님" 또는 "학생"을 고른 뒤 입력합니다.

## 해결하려는 문제와 사용자

**사용자:** 초등학교 담임 교사와 그 반 학생

| 문제 | 해결 방법 |
|---|---|
| 누가 과제를 냈는지 일일이 확인해야 한다. | 반 학생 전체의 제출 여부, 점수, 채점 상태를 한 화면에서 본다. |
| 객관식 채점에 시간이 들어 서술형 피드백에 쓸 시간이 줄어든다. | 객관식은 제출 즉시 서버가 채점하고, 교사는 서술형에 집중한다. |
| 초등학생은 이메일로 가입하고 로그인하기 어렵다. | 교사가 계정을 한 번에 만들고, 학생은 반 코드와 번호로 로그인한다. |
| 먼저 낸 학생이 친구에게 답을 알려 줄 수 있다. | 문항별 맞음/틀림은 마감이 지난 뒤에만 공개한다. |

## 주요 기능

1. **반과 과제 관리(교사):** 반을 만들고 학생 계정을 한 번에 40명까지 만듭니다. 객관식과 서술형을 섞어 과제를 냅니다.
2. **제출과 자동 채점(학생):** 과제를 내면 서버가 객관식을 채점하고 객관식 점수를 바로 보여 줍니다. 제출은 한 번만 할 수 있습니다.
3. **서술형 채점과 피드백(교사 → 학생):** 교사가 제출 현황에서 학생을 골라 점수와 피드백을 저장합니다. 모두 채점하면 최종 점수가 계산되고, 학생이 결과를 확인합니다.

### 시연 순서

마감일이 있는 과제는 마감이 지나야 채점할 수 있습니다. 바로 끝까지 보려면 **마감일을 비워 두고** 과제를 만드세요.

1. 교사로 로그인해 반을 고르고 "과제 만들기"를 누릅니다.
2. 객관식과 서술형 문항을 하나 이상씩 넣고, 마감일 없이 과제를 만듭니다.
3. 로그아웃하고 학생(반 코드 `demo`, 번호 `1`)으로 로그인합니다.
4. 새 과제에 답을 쓰고 "과제 내기"를 누른 뒤 객관식 점수를 확인합니다.
5. 다시 교사로 로그인해 그 과제의 "제출 현황"에서 "채점하기"를 누릅니다.
6. 서술형 점수와 피드백을 쓰고 "채점 저장하기"를 누릅니다.
7. 학생으로 로그인해 서술형 점수, 피드백, 최종 점수를 확인합니다.

시크릿 창을 하나 더 열면 교사와 학생으로 동시에 로그인할 수 있습니다.

## 사용 기술

| 구분 | 기술 |
|---|---|
| 화면과 서버 | Next.js 16 (App Router, Cache Components), React 19, TypeScript |
| 디자인 | Tailwind CSS 4 |
| DB와 로그인 | Supabase (PostgreSQL, Auth, RLS), `@supabase/ssr` |
| 입력 검증 | zod |
| 배포 | Vercel |
| 개발 도구 | Claude Code (수정 후 ESLint를 돌리는 훅, 보안 검토 서브에이전트) |

## 폴더 구조

```text
src/
  app/
    login/        로그인 화면
    teacher/      교사 화면 (반, 과제, 제출 현황, 채점)
    student/      학생 화면 (과제 목록, 제출, 결과)
    api/          서버 API (모든 쓰기 작업)
  components/     함께 쓰는 화면 부품
  lib/
    supabase/     Supabase 클라이언트 (server, client, admin)
    api.ts        API 응답과 오류 처리
    auth.ts       로그인 사용자와 역할 확인
    date.ts       한국 시간과 마감 계산
    grading.ts    객관식 채점
    validators.ts zod 스키마
  proxy.ts        로그인 세션 갱신
supabase/
  schema.sql      테이블, RLS 정책, GRANT (새 DB는 이 파일만 실행)
  patch-*.sql     예전 schema.sql로 만든 DB를 고치는 SQL
docs/
  AI_LOG.md       AI 활용 기록
.claude/          Claude Code 훅과 서브에이전트 설정
```

## 주요 API

| 메서드 | 경로 | 하는 일 | 사용자 |
|---|---|---|---|
| POST | `/api/auth/login` | 로그인 | 모두 |
| POST | `/api/auth/logout` | 로그아웃 | 모두 |
| POST | `/api/classes` | 반 만들기 | 교사 |
| POST | `/api/classes/[id]/students` | 학생 계정 한 번에 만들기 | 담임 |
| POST | `/api/assignments` | 과제, 문항, 정답 저장 | 담임 |
| PATCH | `/api/assignments/[id]` | 과제 제목, 설명, 마감일 고치기 | 담임 |
| DELETE | `/api/assignments/[id]` | 과제 지우기 | 담임 |
| POST | `/api/assignments/[id]/submit` | 과제 제출과 객관식 자동 채점 | 그 반 학생 |
| PATCH | `/api/submissions/[id]/grade` | 서술형 점수와 피드백 저장, 총점 계산 | 담임 |

- 로그인·로그아웃을 뺀 API는 **로그인 확인 → zod 검증 → 역할·소유권 확인 → DB 작업** 순서로 처리합니다.
- 점수는 클라이언트가 보낸 총점이나 정오를 쓰지 않고 서버에서 계산합니다.
- 오류는 `{ "error": "한국어 안내 문장" }` 형식으로 응답합니다.

## DB 설계

### 테이블

| 테이블 | 내용 |
|---|---|
| `classes` | 반 이름, 반 코드, 담임 |
| `profiles` | 역할(교사/학생), 표시 이름, 반, 번호 |
| `assignments` | 과제 제목, 설명, 마감일 |
| `questions` | 문항 순서, 종류(객관식/서술형), 질문, 보기, 배점 |
| `answer_keys` | 객관식 정답. 학생이 읽는 `questions`와 분리 |
| `submissions` | 제출, 객관식 점수, 총점, 상태. 학생마다 과제당 하나 |
| `answers` | 문항별 학생 답, 정오, 점수, 피드백 |

### RLS: 어떤 행을 볼 수 있는가

7개 테이블 모두 RLS를 켰습니다.

| 테이블 | 교사 | 학생 |
|---|---|---|
| `classes` | 자기 반 관리 | 자기 반 조회 |
| `profiles` | 본인과 자기 반 학생 조회 | 본인 조회 |
| `assignments`, `questions` | 자기 반 것 관리 | 자기 반 것 조회 |
| `answer_keys` | 자기 반 것 관리 | **접근 불가** |
| `submissions` | 자기 반 것 조회, 채점 | 자기 것 조회 |
| `answers` | 자기 반 것 조회, 채점 | 자기 것을 **마감 후에만** 조회 (마감일이 없으면 바로) |

마감 조건이 DB 정책에 있어, 학생이 화면을 거치지 않고 Supabase에 직접 요청해도 마감 전에는 문항별 결과를 읽을 수 없습니다.

### GRANT: 어떤 작업을 할 수 있는가

| DB 역할 | 권한 |
|---|---|
| `anon` (로그인 전) | 테이블 권한 없음 |
| `authenticated` (로그인 후) | 필요한 작업만 허용. `submissions`와 `answers`에는 직접 추가하거나 지울 수 없고, 수정은 `total_score`, `status`, `score`, `feedback` 칸만 가능(RLS로 담임만) |
| `service_role` (서버 전용) | 전체 테이블 읽기와 쓰기. `src/lib/supabase/admin.ts`에서만 키를 사용 |

## 로컬 실행 방법

Node.js 20.9 이상과 Supabase 프로젝트가 필요합니다.

1. 패키지를 설치하고 환경변수 파일을 만듭니다.

   ```bash
   npm install
   cp .env.example .env.local
   ```

2. `.env.local`에 자기 Supabase 프로젝트의 값을 넣습니다. 이 파일은 커밋하지 않습니다.

   | 이름 | 넣을 값 |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | 프로젝트 URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 공개용(anon) 키 |
   | `SUPABASE_SERVICE_ROLE_KEY` | 서버 전용(service role) 키. 공개 금지 |

3. Supabase의 SQL Editor에서 `supabase/schema.sql` 전체를 실행합니다. 새 DB라면 `patch-*.sql`은 필요 없습니다.

4. 교사 계정을 만듭니다. 교사 가입 화면은 없으므로 Supabase의 Authentication에서 이메일 확인이 끝난 사용자를 추가한 뒤, SQL Editor에서 실행합니다.

   ```sql
   insert into public.profiles (id, role, display_name)
   select id, 'teacher', '교사1' from auth.users where email = '추가한 이메일';
   ```

5. 실행하고 http://localhost:3000 을 엽니다. 반과 학생 계정은 교사 화면에서 만듭니다.

   ```bash
   npm run dev
   ```

배포 전에는 `npm run lint`와 `npm run build`로 확인합니다.

## AI 활용 기록

Claude Code로 계획, 구현, 시험, 보안 검토를 진행한 과정은 [docs/AI_LOG.md](docs/AI_LOG.md)에 있습니다.

## 아쉬운 점과 개선 계획

| 아쉬운 점 | 개선 계획 |
|---|---|
| 한 번에 만든 학생들은 처음 비밀번호가 같고 바꿀 수 없어, 친구 번호로 로그인할 수 있습니다. | 학생마다 다른 비밀번호를 만들고, 비밀번호 변경 기능을 넣습니다. |
| 과제, 문항, 정답을 차례로 저장해서, 도중에 서버가 멈추면 일부만 남을 수 있습니다. | 저장 과정을 DB 함수 하나(한 트랜잭션)로 묶어 모두 저장되거나 모두 취소되게 합니다. |
| 제출 직후 객관식 총점이 보여서, 객관식이 1개이거나 만점·0점이거나 배점이 서로 다르면 마감 전에 정답을 짐작할 수 있습니다. | 점수를 별도 테이블로 옮기고, 총점도 마감 후에만 공개하는 선택지를 둡니다. |
| 서술형은 교사가 모두 직접 읽고 채점해야 합니다. | AI가 점수와 피드백 초안을 제안하고 교사가 확인해 확정하는 채점 보조 기능을 넣습니다. 학생 이름은 AI에 보내지 않습니다. |
