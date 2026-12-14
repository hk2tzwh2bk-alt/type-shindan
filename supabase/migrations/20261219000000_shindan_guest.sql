-- ログインしなくても「限定公開」「非公開」の診断を作れるようにする。
-- ログインなしで作った診断は作成者がいない代わりに、編集キー(のハッシュ)で編集する。
-- 一覧に載せる(listed)にはログインが必要。

alter table public.shindan_quizzes alter column owner_id drop not null;
alter table public.shindan_quizzes add column if not exists edit_key_hash text;
alter table public.shindan_quizzes drop constraint if exists shindan_quizzes_guest_check;
alter table public.shindan_quizzes add constraint shindan_quizzes_guest_check
  check (owner_id is not null or (edit_key_hash is not null and listed = false));
create index if not exists shindan_quizzes_guest_created_idx
  on public.shindan_quizzes (created_at) where owner_id is null;

-- 作成。サイト全体で1時間に300件まで(IPごとの制限はアプリ側)
create or replace function public.shindan_guest_create(p_id text, p_definition jsonb, p_published boolean, p_key_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if length(coalesce(p_key_hash, '')) < 32 then
    raise exception 'bad key';
  end if;
  if (select count(*) from public.shindan_quizzes where owner_id is null and created_at > now() - interval '1 hour') >= 300 then
    raise exception 'rate limited';
  end if;
  insert into public.shindan_quizzes (id, owner_id, edit_key_hash, definition, published, listed)
  values (p_id, null, p_key_hash, p_definition, p_published, false);
end;
$$;

create or replace function public.shindan_guest_get_for_edit(p_id text, p_key_hash text)
returns table (definition jsonb, published boolean, hidden boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select q.definition, q.published, q.hidden from public.shindan_quizzes q
   where q.id = p_id and q.owner_id is null and q.edit_key_hash = p_key_hash;
$$;

create or replace function public.shindan_guest_update(p_id text, p_key_hash text, p_definition jsonb, p_published boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  update public.shindan_quizzes
     set definition = p_definition, published = p_published, listed = false, updated_at = now()
   where id = p_id and owner_id is null and edit_key_hash = p_key_hash;
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

create or replace function public.shindan_guest_delete(p_id text, p_key_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  delete from public.shindan_quizzes where id = p_id and owner_id is null and edit_key_hash = p_key_hash;
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

-- ログインした人が、編集キーを持っているゲストの診断を自分のものにする
create or replace function public.shindan_claim(p_id text, p_key_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  update public.shindan_quizzes
     set owner_id = auth.uid(), edit_key_hash = null
   where id = p_id and owner_id is null and edit_key_hash = p_key_hash;
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

revoke all on function public.shindan_guest_create(text, jsonb, boolean, text) from public;
revoke all on function public.shindan_guest_get_for_edit(text, text) from public;
revoke all on function public.shindan_guest_update(text, text, jsonb, boolean) from public;
revoke all on function public.shindan_guest_delete(text, text) from public;
revoke all on function public.shindan_claim(text, text) from public, anon;
grant execute on function public.shindan_guest_create(text, jsonb, boolean, text) to anon, authenticated;
grant execute on function public.shindan_guest_get_for_edit(text, text) to anon, authenticated;
grant execute on function public.shindan_guest_update(text, text, jsonb, boolean) to anon, authenticated;
grant execute on function public.shindan_guest_delete(text, text) to anon, authenticated;
grant execute on function public.shindan_claim(text, text) to authenticated;
