-- 編集URL(編集キー)方式をやめ、Googleログインした作成者が自分の診断を管理する方式にする。
-- 編集キー方式で作った診断は引き継がない。

delete from public.shindan_quizzes;

alter table public.shindan_quizzes drop column if exists edit_key_hash;
alter table public.shindan_quizzes add column if not exists owner_id uuid not null references auth.users (id) on delete cascade;
create index if not exists shindan_quizzes_owner_idx on public.shindan_quizzes (owner_id, updated_at desc);

drop function if exists public.shindan_create(text, text, jsonb, boolean, boolean);
drop function if exists public.shindan_update(text, text, jsonb, boolean, boolean);
drop function if exists public.shindan_get_for_edit(text, text);

-- 作成。ログイン中のユーザーを作成者にする
create function public.shindan_create(p_id text, p_definition jsonb, p_published boolean, p_listed boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  -- 連投対策:1人あたり1時間に20件まで
  if (select count(*) from public.shindan_quizzes where owner_id = uid and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'rate limited';
  end if;
  insert into public.shindan_quizzes (id, owner_id, definition, published, listed)
  values (p_id, uid, p_definition, p_published, p_listed);
end;
$$;

-- 更新。作成者以外は false
create function public.shindan_update(p_id text, p_definition jsonb, p_published boolean, p_listed boolean)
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
   where id = p_id and owner_id = auth.uid();
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

-- 削除。作成者以外は false
create function public.shindan_delete(p_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  delete from public.shindan_quizzes where id = p_id and owner_id = auth.uid();
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

-- 編集用に読む(作成者だけ)
create function public.shindan_get_for_edit(p_id text)
returns table (definition jsonb, published boolean, listed boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select q.definition, q.published, q.listed from public.shindan_quizzes q
   where q.id = p_id and q.owner_id = auth.uid();
$$;

-- 自分の診断の一覧
create function public.shindan_my_list()
returns table (
  id text,
  title text,
  published boolean,
  listed boolean,
  type_count integer,
  question_count integer,
  play_count integer,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select q.id, q.definition->>'title', q.published, q.listed,
         jsonb_array_length(q.definition->'types'),
         jsonb_array_length(q.definition->'questions'),
         q.play_count, q.updated_at
    from public.shindan_quizzes q
   where q.owner_id = auth.uid()
   order by q.updated_at desc;
$$;

revoke all on function public.shindan_create(text, jsonb, boolean, boolean) from public, anon;
revoke all on function public.shindan_update(text, jsonb, boolean, boolean) from public, anon;
revoke all on function public.shindan_delete(text) from public, anon;
revoke all on function public.shindan_get_for_edit(text) from public, anon;
revoke all on function public.shindan_my_list() from public, anon;
grant execute on function public.shindan_create(text, jsonb, boolean, boolean) to authenticated;
grant execute on function public.shindan_update(text, jsonb, boolean, boolean) to authenticated;
grant execute on function public.shindan_delete(text) to authenticated;
grant execute on function public.shindan_get_for_edit(text) to authenticated;
grant execute on function public.shindan_my_list() to authenticated;

-- 回答側はログインしていてもいなくても使える
grant execute on function public.shindan_get(text) to authenticated;
grant execute on function public.shindan_list(text, text, integer, integer) to authenticated;
grant execute on function public.shindan_record_play(text) to authenticated;
revoke all on public.shindan_quizzes from anon, authenticated;
