-- =============================================================================
-- Storage buckets. Object paths are always prefixed with the coach id:
--   <coach_id>/...                 (logos, content)
--   <coach_id>/<player_id>/...     (profile images, private player documents)
-- Every bucket is private; the app serves files through short-lived signed URLs.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('business-logos',   'business-logos',   false, 2097152,   array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
  ('profile-images',   'profile-images',   false, 5242880,   array['image/png', 'image/jpeg', 'image/webp']),
  ('content',          'content',          false, 524288000, array['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime']),
  ('player-documents', 'player-documents', false, 20971520,  array['application/pdf', 'image/png', 'image/jpeg'])
on conflict (id) do nothing;

-- Coach: full access to objects under their own coach id prefix, in all buckets.
create policy storage_coach_all on storage.objects
  for all to authenticated
  using (
    bucket_id in ('business-logos', 'profile-images', 'content', 'player-documents')
    and (storage.foldername(name))[1] = (select private.current_coach_id())::text
  )
  with check (
    bucket_id in ('business-logos', 'profile-images', 'content', 'player-documents')
    and (storage.foldername(name))[1] = (select private.current_coach_id())::text
  );

-- Player: read their coach's logo.
create policy storage_player_logo_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'business-logos'
    and (storage.foldername(name))[1] = (select private.current_player_coach_id())::text
  );

-- Player: read/write their own profile image folder.
create policy storage_player_profile_image on storage.objects
  for all to authenticated
  using (
    bucket_id = 'profile-images'
    and (storage.foldername(name))[1] = (select private.current_player_coach_id())::text
    and (storage.foldername(name))[2] = (select private.current_player_id())::text
  )
  with check (
    bucket_id = 'profile-images'
    and (storage.foldername(name))[1] = (select private.current_player_coach_id())::text
    and (storage.foldername(name))[2] = (select private.current_player_id())::text
  );

-- Player: read their own private documents (coach uploads them).
create policy storage_player_documents_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'player-documents'
    and (storage.foldername(name))[1] = (select private.current_player_coach_id())::text
    and (storage.foldername(name))[2] = (select private.current_player_id())::text
  );

-- Player: read uploaded content files only when the content row is visible
-- to them under the educational_content RLS policy.
create policy storage_player_content_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'content'
    and exists (
      select 1 from public.educational_content c
      where c.storage_path = storage.objects.name
    )
  );
