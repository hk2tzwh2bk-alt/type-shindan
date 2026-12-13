-- 運営が作った公式診断の目印
alter table public.shindan_quizzes add column if not exists official boolean not null default false;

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
   where q.published and q.listed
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
