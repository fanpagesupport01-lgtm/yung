insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'afterglow-media',
  'afterglow-media',
  true,
  52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view Afterglow media" on storage.objects;
create policy "Public can view Afterglow media" on storage.objects
  for select to anon, authenticated using (bucket_id = 'afterglow-media');

drop policy if exists "Admins upload Afterglow media" on storage.objects;
create policy "Admins upload Afterglow media" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'afterglow-media' and public.is_admin()
  );

drop policy if exists "Admins delete Afterglow media" on storage.objects;
create policy "Admins delete Afterglow media" on storage.objects
  for delete to authenticated using (
    bucket_id = 'afterglow-media' and public.is_admin()
  );
