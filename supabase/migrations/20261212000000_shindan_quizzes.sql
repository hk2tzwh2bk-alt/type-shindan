-- タイプ診断ツールの診断本体。
-- 同じSupabaseプロジェクトの他のテーブルと区別するため shindan_ を付ける。
-- テーブルは RLS をオンにしてポリシーを作らず、anon / authenticated からは直接読み書きできない。
-- 読み書きは下の security definer 関数だけを通す。

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.shindan_quizzes (
  id text primary key,
  edit_key_hash text not null,
  definition jsonb not null,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shindan_quizzes_definition_size check (octet_length(definition::text) <= 300000)
);

alter table public.shindan_quizzes enable row level security;
revoke all on public.shindan_quizzes from anon, authenticated;

create index if not exists shindan_quizzes_created_at_idx on public.shindan_quizzes (created_at);

-- 作成。編集キーはハッシュだけを保存する
create or replace function public.shindan_create(p_id text, p_edit_key text, p_definition jsonb, p_published boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if length(p_edit_key) < 20 then
    raise exception 'edit key too short';
  end if;
  -- 全体で1分あたりの作成数を抑える(連投対策の最後の砦)
  if (select count(*) from public.shindan_quizzes where created_at > now() - interval '1 minute') >= 60 then
    raise exception 'rate limited';
  end if;
  insert into public.shindan_quizzes (id, edit_key_hash, definition, published)
  values (p_id, encode(extensions.digest(p_edit_key, 'sha256'), 'hex'), p_definition, p_published);
end;
$$;

-- 更新。編集キーが合わなければ false
create or replace function public.shindan_update(p_id text, p_edit_key text, p_definition jsonb, p_published boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  update public.shindan_quizzes
     set definition = p_definition, published = p_published, updated_at = now()
   where id = p_id
     and edit_key_hash = encode(extensions.digest(p_edit_key, 'sha256'), 'hex');
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

-- 公開中の診断を読む
create or replace function public.shindan_get(p_id text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select definition from public.shindan_quizzes where id = p_id and published;
$$;

-- 編集用に読む(非公開も含む)。編集キーが合わなければ null
create or replace function public.shindan_get_for_edit(p_id text, p_edit_key text)
returns table (definition jsonb, published boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select q.definition, q.published from public.shindan_quizzes q
   where q.id = p_id
     and q.edit_key_hash = encode(extensions.digest(p_edit_key, 'sha256'), 'hex');
$$;

revoke all on function public.shindan_create(text, text, jsonb, boolean) from public;
revoke all on function public.shindan_update(text, text, jsonb, boolean) from public;
revoke all on function public.shindan_get(text) from public;
revoke all on function public.shindan_get_for_edit(text, text) from public;
grant execute on function public.shindan_create(text, text, jsonb, boolean) to anon;
grant execute on function public.shindan_update(text, text, jsonb, boolean) to anon;
grant execute on function public.shindan_get(text) to anon;
grant execute on function public.shindan_get_for_edit(text, text) to anon;
