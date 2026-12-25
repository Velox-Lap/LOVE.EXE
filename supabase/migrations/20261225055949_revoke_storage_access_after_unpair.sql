drop policy if exists love_media_select_owner_or_shared on storage.objects;

create policy love_media_select_owner_or_shared
  on storage.objects for select to authenticated
  using (
    bucket_id = 'love-media'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1
        from public.media_assets asset
        join public.couples couple on couple.id = asset.couple_id
        where asset.bucket_id = storage.objects.bucket_id
          and asset.object_path = storage.objects.name
          and asset.visibility = 'shared'
          and couple.status = 'active'
          and public.are_couple_members(asset.owner_id, (select auth.uid()))
      )
    )
  );
