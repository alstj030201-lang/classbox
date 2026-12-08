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

create or replace function public.is_class_teacher(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.classes where id = cid and teacher_id = auth.uid())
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
  using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());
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

create policy "학생: 내 답 조회" on public.answers for select
  using (exists (select 1 from public.submissions s
    where s.id = submission_id and s.student_id = auth.uid()));
create policy "교사: 답 조회" on public.answers for select
  using (exists (select 1 from public.submissions s
    where s.id = submission_id and public.is_class_teacher(public.assignment_class(s.assignment_id))));
create policy "교사: 서술형 채점" on public.answers for update
  using (exists (select 1 from public.submissions s
    where s.id = submission_id and public.is_class_teacher(public.assignment_class(s.assignment_id))))
  with check (exists (select 1 from public.submissions s
    where s.id = submission_id and public.is_class_teacher(public.assignment_class(s.assignment_id))));