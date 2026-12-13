-- みんなの診断の一覧・検索・人気順のための変更。
-- listed: 一覧と検索に載せるか(false なら URL を知っている人だけ回答できる「限定公開」)
-- play_count: 最後まで回答された回数

alter table public.shindan_quizzes add column if not exists listed boolean not null default true;
alter table public.shindan_quizzes add column if not exists play_count integer not null default 0;

create index if not exists shindan_quizzes_listed_created_idx on public.shindan_quizzes (created_at desc) where published and listed;
create index if not exists shindan_quizzes_listed_play_idx on public.shindan_quizzes (play_count desc) where published and listed;

drop function if exists public.shindan_create(text, text, jsonb, boolean);
drop function if exists public.shindan_update(text, text, jsonb, boolean);
drop function if exists public.shindan_get_for_edit(text, text);

create function public.shindan_create(p_id text, p_edit_key text, p_definition jsonb, p_published boolean, p_listed boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if length(p_edit_key) < 20 then
    raise exception 'edit key too short';
  end if;
  if (select count(*) from public.shindan_quizzes where created_at > now() - interval '1 minute') >= 60 then
    raise exception 'rate limited';
  end if;
  insert into public.shindan_quizzes (id, edit_key_hash, definition, published, listed)
  values (p_id, encode(extensions.digest(p_edit_key, 'sha256'), 'hex'), p_definition, p_published, p_listed);
end;
$$;

create function public.shindan_update(p_id text, p_edit_key text, p_definition jsonb, p_published boolean, p_listed boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  update public.shindan_quizzes
     set definition = p_definition, published = p_published, listed = p_listed, updated_at = now()
   where id = p_id
     and edit_key_hash = encode(extensions.digest(p_edit_key, 'sha256'), 'hex');
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

create function public.shindan_get_for_edit(p_id text, p_edit_key text)
returns table (definition jsonb, published boolean, listed boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select q.definition, q.published, q.listed from public.shindan_quizzes q
   where q.id = p_id
     and q.edit_key_hash = encode(extensions.digest(p_edit_key, 'sha256'), 'hex');
$$;

-- 一覧。p_sort は 'new'(新着順)か 'popular'(回答数順)。p_query はタイトルと説明の部分一致
create or replace function public.shindan_list(p_sort text, p_query text, p_limit integer, p_offset integer)
returns table (
  id text,
  title text,
  description text,
  type_count integer,
  question_count integer,
  play_count integer,
  created_at timestamptz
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
         q.created_at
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

-- 最後まで回答されたら1増やす
create or replace function public.shindan_record_play(p_id text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.shindan_quizzes set play_count = play_count + 1 where id = p_id and published;
$$;

revoke all on function public.shindan_create(text, text, jsonb, boolean, boolean) from public;
revoke all on function public.shindan_update(text, text, jsonb, boolean, boolean) from public;
revoke all on function public.shindan_get_for_edit(text, text) from public;
revoke all on function public.shindan_list(text, text, integer, integer) from public;
revoke all on function public.shindan_record_play(text) from public;
grant execute on function public.shindan_create(text, text, jsonb, boolean, boolean) to anon;
grant execute on function public.shindan_update(text, text, jsonb, boolean, boolean) to anon;
grant execute on function public.shindan_get_for_edit(text, text) to anon;
grant execute on function public.shindan_list(text, text, integer, integer) to anon;
grant execute on function public.shindan_record_play(text) to anon;
