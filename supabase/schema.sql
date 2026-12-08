-- ========== 1. 테이블 ==========
create table public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 50),
  code text not null unique check (code ~ '^[a-z0-9]{4,12}$'),
  teacher_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('teacher', 'student')),
  display_name text not null,
  class_id uuid references public.classes(id) on delete set null,
  student_no int check (student_no between 1 and 99),
  created_at timestamptz not null default now(),
  unique (class_id, student_no)
);

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  description text not null default '',
  due_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  order_no int not null,
  type text not null check (type in ('choice', 'essay')),
  prompt text not null,
  options jsonb,
  points int not null default 10 check (points between 0 and 100)
);

create table public.answer_keys (
  question_id uuid primary key references public.questions(id) on delete cascade,
  answer text not null
);

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  submitted_at timestamptz not null default now(),
  auto_score int not null default 0,
  total_score int,
  status text not null default 'submitted' check (status in ('submitted', 'graded')),
  unique (assignment_id, student_id)
);

create table public.answers (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  response text not null default '',
  is_correct boolean,
  score int,
  feedback text,
  unique (submission_id, question_id)
);

-- ========== 2. 권한 확인용 함수 ==========
create or replace function public.my_class_id() returns uuid
language sql stable security definer set search_path = public as $$
  select class_id from public.profiles where id = auth.uid()
$$;

create or replace function public.is_teacher() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'teacher')
$$;

create or replace function public.is_class_teacher(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_teacher()
    and exists (select 1 from public.classes where id = cid and teacher_id = auth.uid())
$$;

create or replace function public.assignment_class(aid uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select class_id from public.assignments where id = aid
$$;

-- ========== 3. RLS 켜기 ==========
alter table public.classes     enable row level security;
alter table public.profiles    enable row level security;
alter table public.assignments enable row level security;
alter table public.questions   enable row level security;
alter table public.answer_keys enable row level security;
alter table public.submissions enable row level security;
alter table public.answers     enable row level security;

-- ========== 4. 정책 ==========
create policy "교사: 내 반 관리" on public.classes for all
  using (teacher_id = auth.uid() and public.is_teacher())
  with check (teacher_id = auth.uid() and public.is_teacher());
create policy "학생: 내 반 조회" on public.classes for select
  using (id = public.my_class_id());

create policy "본인 프로필 조회" on public.profiles for select
  using (id = auth.uid());
create policy "교사: 우리 반 학생 조회" on public.profiles for select
  using (public.is_class_teacher(class_id));

create policy "교사: 과제 관리" on public.assignments for all
  using (public.is_class_teacher(class_id))
  with check (public.is_class_teacher(class_id));
create policy "학생: 우리 반 과제 조회" on public.assignments for select
  using (class_id = public.my_class_id());

create policy "교사: 문항 관리" on public.questions for all
  using (public.is_class_teacher(public.assignment_class(assignment_id)))
  with check (public.is_class_teacher(public.assignment_class(assignment_id)));
create policy "학생: 우리 반 문항 조회" on public.questions for select
  using (public.assignment_class(assignment_id) = public.my_class_id());

create policy "교사만: 정답 관리" on public.answer_keys for all
  using (exists (select 1 from public.questions q
    where q.id = question_id and public.is_class_teacher(public.assignment_class(q.assignment_id))))
  with check (exists (select 1 from public.questions q
    where q.id = question_id and public.is_class_teacher(public.assignment_class(q.assignment_id))));

create policy "학생: 내 제출 조회" on public.submissions for select
  using (student_id = auth.uid());
create policy "교사: 제출 조회" on public.submissions for select
  using (public.is_class_teacher(public.assignment_class(assignment_id)));
create policy "교사: 채점 저장" on public.submissions for update
  using (public.is_class_teacher(public.assignment_class(assignment_id)))
  with check (public.is_class_teacher(public.assignment_class(assignment_id)));

-- 먼저 낸 학생이 답을 알려 주지 못하게, 문항별 결과는 마감이 지난 뒤에만 보인다.
-- (마감일이 없으면 바로 보인다)
create policy "학생: 내 답 조회" on public.answers for select
  using (exists (select 1 from public.submissions s
    join public.assignments a on a.id = s.assignment_id
    where s.id = submission_id and s.student_id = auth.uid()
      and (a.due_at is null or a.due_at <= now())));
create policy "교사: 답 조회" on public.answers for select
  using (exists (select 1 from public.submissions s
    where s.id = submission_id and public.is_class_teacher(public.assignment_class(s.assignment_id))));
create policy "교사: 서술형 채점" on public.answers for update
  using (exists (select 1 from public.submissions s
    where s.id = submission_id and public.is_class_teacher(public.assignment_class(s.assignment_id))))
  with check (exists (select 1 from public.submissions s
    where s.id = submission_id and public.is_class_teacher(public.assignment_class(s.assignment_id))));

-- ========== 5. 권한(GRANT) ==========
-- GRANT는 "이 테이블을 쓸 수 있는가", 위의 RLS 정책은 "어떤 행을 쓸 수 있는가"를 정한다.
-- 테이블이나 함수를 새로 만들면 여기에도 추가한다.

-- 자동으로 주어진 권한이 있으면 먼저 거둔다. anon(로그인 전)에는 아무 권한도 주지 않는다.
revoke all on public.classes, public.profiles, public.assignments, public.questions,
  public.answer_keys, public.submissions, public.answers from anon, authenticated;
revoke execute on function public.my_class_id(), public.is_teacher(),
  public.is_class_teacher(uuid), public.assignment_class(uuid) from public, anon;

grant usage on schema public to authenticated, service_role;

-- 로그인한 사용자 (실제로 볼 수 있는 행은 RLS가 정한다)
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.classes to authenticated;
grant select, insert, update, delete on public.assignments to authenticated;
grant select, insert, update, delete on public.questions to authenticated;
grant select, insert, update, delete on public.answer_keys to authenticated;
-- 제출은 서버 API(service_role)가 저장한다. 교사는 채점 칸만 고칠 수 있다.
grant select, update (total_score, status) on public.submissions to authenticated;
grant select, update (score, feedback) on public.answers to authenticated;

-- RLS 정책이 부르는 함수
grant execute on function public.my_class_id(), public.is_teacher(),
  public.is_class_teacher(uuid), public.assignment_class(uuid) to authenticated;

-- 서버 API 전용 (RLS를 무시하므로 src/lib/supabase/admin.ts에서만 쓴다)
grant select, insert, update, delete on public.classes, public.profiles, public.assignments,
  public.questions, public.answer_keys, public.submissions, public.answers to service_role;
