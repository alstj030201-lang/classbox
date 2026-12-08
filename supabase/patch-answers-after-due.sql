-- 보완 SQL: Supabase SQL Editor에 전체를 복사해서 한 번 실행한다.
-- 학생이 문항별 맞음/틀림을 마감이 지난 뒤에만 읽을 수 있게 한다. (마감일이 없으면 바로)
-- schema.sql에도 같은 내용이 있다. 데이터는 바꾸지 않으며, 여러 번 실행해도 된다.

alter policy "학생: 내 답 조회" on public.answers
  using (exists (select 1 from public.submissions s
    join public.assignments a on a.id = s.assignment_id
    where s.id = submission_id and s.student_id = auth.uid()
      and (a.due_at is null or a.due_at <= now())));

-- 확인: true면 잘 적용된 것이다.
select qual like '%due_at%' as "마감 조건 적용됨"
from pg_policies
where schemaname = 'public' and tablename = 'answers' and policyname = '학생: 내 답 조회';
