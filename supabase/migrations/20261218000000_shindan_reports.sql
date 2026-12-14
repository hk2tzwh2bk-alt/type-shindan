-- 報告と、運営による非表示

alter table public.shindan_quizzes add column if not exists hidden boolean not null default false;

-- 非表示の診断は回答も一覧もできない
create or replace function public.shindan_get(p_id text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select definition from public.shindan_quizzes where id = p_id and published and not hidden;
$$;

create or replace function public.shindan_record_play(p_id text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.shindan_quizzes set play_count = play_count + 1 where id = p_id and published and not hidden;
$$;

drop function if exists public.shindan_list(text, text, integer, integer);
create function public.shindan_list(p_sort text, p_query text, p_limit integer, p_offset integer)
returns table (
  id text,
  title text,
  description text,
  type_count integer,
  question_count integer,
  play_count integer,
  created_at timestamptz,
  official boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select q.id,
         q.definition->>'title',
         left(q.definition->>'description', 140),
         jsonb_array_length(q.definition->'types'),
         jsonb_array_length(q.definition->'questions'),
         q.play_count,
         q.created_at,
         q.official
    from public.shindan_quizzes q
   where q.published and q.listed and not q.hidden
     and (
       coalesce(p_query, '') = ''
       or strpos(lower(q.definition->>'title'), lower(p_query)) > 0
       or strpos(lower(q.definition->>'description'), lower(p_query)) > 0
     )
   order by
     case when p_sort = 'popular' then q.play_count end desc nulls last,
     q.created_at desc
   limit least(greatest(coalesce(p_limit, 24), 1), 60)
  offset greatest(coalesce(p_offset, 0), 0);
$$;
revoke all on function public.shindan_list(text, text, integer, integer) from public;
grant execute on function public.shindan_list(text, text, integer, integer) to anon, authenticated;

-- 作成者には非表示になっていることを見せる
drop function if exists public.shindan_my_list();
create function public.shindan_my_list()
returns table (
  id text,
  title text,
  published boolean,
  listed boolean,
  type_count integer,
  question_count integer,
  play_count integer,
  updated_at timestamptz,
  hidden boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select q.id, q.definition->>'title', q.published, q.listed,
         jsonb_array_length(q.definition->'types'),
         jsonb_array_length(q.definition->'questions'),
         q.play_count, q.updated_at, q.hidden
    from public.shindan_quizzes q
   where q.owner_id = auth.uid()
   order by q.updated_at desc;
$$;
revoke all on function public.shindan_my_list() from public, anon;
grant execute on function public.shindan_my_list() to authenticated;

-- 報告
create table if not exists public.shindan_reports (
  id bigint generated always as identity primary key,
  quiz_id text not null references public.shindan_quizzes(id) on delete cascade,
  reason text not null check (reason in ('rights', 'offensive', 'personal', 'other')),
  detail text not null default '' check (char_length(detail) <= 500),
  reporter uuid references auth.users(id) on delete set null,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists shindan_reports_quiz_idx on public.shindan_reports (quiz_id, created_at);
alter table public.shindan_reports enable row level security;
revoke all on public.shindan_reports from anon, authenticated;

create or replace function public.shindan_report(p_quiz_id text, p_reason text, p_detail text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.shindan_quizzes where id = p_quiz_id and published) then
    return false;
  end if;
  -- 1つの診断への報告は1時間に30件まで
  if (select count(*) from public.shindan_reports
       where quiz_id = p_quiz_id and created_at > now() - interval '1 hour') >= 30 then
    return true;
  end if;
  insert into public.shindan_reports (quiz_id, reason, detail, reporter)
  values (p_quiz_id, p_reason, left(coalesce(p_detail, ''), 500), auth.uid());
  return true;
end;
$$;
revoke all on function public.shindan_report(text, text, text) from public;
grant execute on function public.shindan_report(text, text, text) to anon, authenticated;

-- 運営
create table if not exists public.shindan_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.shindan_admins enable row level security;
revoke all on public.shindan_admins from anon, authenticated;

create or replace function public.shindan_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.shindan_admins where user_id = auth.uid());
$$;

create or replace function public.shindan_admin_reports()
returns table (
  report_id bigint,
  quiz_id text,
  title text,
  hidden boolean,
  reason text,
  detail text,
  resolved boolean,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.shindan_admins where user_id = auth.uid()) then
    raise exception 'forbidden';
  end if;
  return query
    select r.id, r.quiz_id, q.definition->>'title', q.hidden, r.reason, r.detail, r.resolved, r.created_at
      from public.shindan_reports r
      join public.shindan_quizzes q on q.id = r.quiz_id
     order by r.resolved, r.created_at desc
     limit 200;
end;
$$;

create or replace function public.shindan_admin_set_hidden(p_quiz_id text, p_hidden boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.shindan_admins where user_id = auth.uid()) then
    raise exception 'forbidden';
  end if;
  update public.shindan_quizzes set hidden = p_hidden where id = p_quiz_id;
  update public.shindan_reports set resolved = true where quiz_id = p_quiz_id;
end;
$$;

create or replace function public.shindan_admin_resolve(p_quiz_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.shindan_admins where user_id = auth.uid()) then
    raise exception 'forbidden';
  end if;
  update public.shindan_reports set resolved = true where quiz_id = p_quiz_id;
end;
$$;

revoke all on function public.shindan_is_admin() from public, anon;
revoke all on function public.shindan_admin_reports() from public, anon;
revoke all on function public.shindan_admin_set_hidden(text, boolean) from public, anon;
revoke all on function public.shindan_admin_resolve(text) from public, anon;
grant execute on function public.shindan_is_admin() to authenticated;
grant execute on function public.shindan_admin_reports() to authenticated;
grant execute on function public.shindan_admin_set_hidden(text, boolean) to authenticated;
grant execute on function public.shindan_admin_resolve(text) to authenticated;
