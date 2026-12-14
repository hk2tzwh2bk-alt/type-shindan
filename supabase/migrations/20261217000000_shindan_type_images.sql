-- 診断のタイプ画像。本人のフォルダ({uid}/...)にだけアップロードできる
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shindan-type-images', 'shindan-type-images', true, 3145728, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "shindan_type_images_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'shindan-type-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "shindan_type_images_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'shindan-type-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "shindan_type_images_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'shindan-type-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
