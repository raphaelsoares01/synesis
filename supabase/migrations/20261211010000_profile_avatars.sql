begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('synesis-profile-avatars', 'synesis-profile-avatars', false, 400000, array['image/jpeg'])
on conflict (id) do nothing;

create policy synesis_profile_avatar_owner_boundary on storage.objects
  as restrictive for all to public
  using (
    bucket_id <> 'synesis-profile-avatars'
    or (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id <> 'synesis-profile-avatars'
    or (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy synesis_profile_avatar_read on storage.objects
  for select to authenticated using (bucket_id = 'synesis-profile-avatars');

create policy synesis_profile_avatar_upload on storage.objects
  for insert to authenticated with check (bucket_id = 'synesis-profile-avatars');

create policy synesis_profile_avatar_remove on storage.objects
  for delete to authenticated using (bucket_id = 'synesis-profile-avatars');

commit;
