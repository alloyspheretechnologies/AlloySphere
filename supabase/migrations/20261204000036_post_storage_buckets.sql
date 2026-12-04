-- Storage for community feed posts.
--
-- Feed uploads went to the private `documents` bucket under `posts/<id>/...`.
-- That bucket's policies require the first folder to be a workspace id, so
-- every feed upload was rejected, and images were linked through a public URL
-- the private bucket never serves. This adds two dedicated buckets:
--
--   post-media        public, images only, 10 MB, shown inline in the feed
--   post-attachments  private, documents, 20 MB, signed-in members download
--
-- In both, people can only write and delete inside their own folder
-- (`<auth uid>/...`). Safe to re-run.

begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('post-media', 'post-media', true, 10485760,
   array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('post-attachments', 'post-attachments', false, 20971520,
   array[
     'application/pdf',
     'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
     'application/vnd.openxmlformats-officedocument.presentationml.presentation',
     'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
     'text/plain',
     'text/csv'
   ])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- post-media: public bucket, so reads need no policy. Writes: own folder only.
drop policy if exists post_media_insert on storage.objects;
create policy post_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'post-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists post_media_delete on storage.objects;
create policy post_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'post-media' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- post-attachments: any signed-in member may read (the feed is members-only);
-- writes and deletes only in the uploader's own folder.
drop policy if exists post_attachments_select on storage.objects;
create policy post_attachments_select on storage.objects for select to authenticated
  using (bucket_id = 'post-attachments');

drop policy if exists post_attachments_insert on storage.objects;
create policy post_attachments_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'post-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists post_attachments_delete on storage.objects;
create policy post_attachments_delete on storage.objects for delete to authenticated
  using (bucket_id = 'post-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;
