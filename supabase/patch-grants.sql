-- 보완 SQL: Supabase SQL Editor에 전체를 복사해서 한 번 실행한다.
-- schema.sql의 GRANT와 classes 정책을 이미 적용한 DB에서 쓴다. (is_teacher() 함수가 있어야 한다)
-- 테이블의 데이터는 바꾸지 않으며, 여러 번 실행해도 된다.

begin;  -- 중간에 오류가 나면 전체 취소

-- (1) 두 테이블의 "모든 칸 수정" 권한을 거두고, 채점에 필요한 칸만 다시 허용한다.
revoke update on public.submissions, public.answers from authenticated;
grant update (total_score, status) on public.submissions to authenticated;
grant update (score, feedback) on public.answers to authenticated;

-- (2) "이 반의 담당 교사인가"를 확인할 때 역할이 teacher인지도 본다.
create or replace function public.is_class_teacher(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_teacher()
    and exists (select 1 from public.classes where id = cid and teacher_id = auth.uid())
$$;

-- (3) 로그인하지 않은 사용자(anon)의 테이블 권한을 모두 거둔다.
revoke all on public.classes, public.profiles, public.assignments, public.questions,
  public.answer_keys, public.submissions, public.answers from anon;

-- (4) 함수를 누구나 부를 수 있는 기본 권한을 거둔다. authenticated의 실행 권한은 남는다.
revoke execute on function public.my_class_id(), public.is_teacher(),
  public.is_class_teacher(uuid), public.assignment_class(uuid) from public, anon;

commit;

-- 확인: 아래 다섯 값이 모두 true면 잘 적용된 것이다.
select
  has_table_privilege('authenticated', 'public.profiles', 'select') as "로그인 조회 가능",
  not has_column_privilege('authenticated', 'public.submissions', 'auto_score', 'update') as "자동 점수 수정 막힘",
  not has_column_privilege('authenticated', 'public.answers', 'response', 'update') as "학생 답 수정 막힘",
  has_column_privilege('authenticated', 'public.answers', 'score', 'update') as "서술형 채점 가능",
  not has_function_privilege('anon', 'public.is_teacher()', 'execute') as "비로그인 함수 실행 막힘";
