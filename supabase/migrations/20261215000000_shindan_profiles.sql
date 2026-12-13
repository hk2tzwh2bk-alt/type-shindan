-- 作成者のプロフィール(表示名とアイコン画像)

create table if not exists public.shindan_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 30),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 500),
  updated_at timestamptz not null default now()
);

alter table public.shindan_profiles enable row level security;

create policy "shindan_profiles_read" on public.shindan_profiles
  for select to anon, authenticated using (true);
create policy "shindan_profiles_insert_own" on public.shindan_profiles
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "shindan_profiles_update_own" on public.shindan_profiles
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select on public.shindan_profiles to anon, authenticated;
grant insert, update on public.shindan_profiles to authenticated;

-- アイコン画像。各ユーザーは自分のID名のフォルダにだけ書き込める
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shindan-avatars', 'shindan-avatars', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "shindan_avatars_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'shindan-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "shindan_avatars_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'shindan-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "shindan_avatars_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'shindan-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
