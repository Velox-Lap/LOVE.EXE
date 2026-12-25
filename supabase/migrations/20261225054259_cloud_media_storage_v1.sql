-- Private cloud media with owner-only writes and opt-in paired reads.
create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.player_profiles(id) on delete cascade,
  couple_id uuid references public.couples(id) on delete set null,
  bucket_id text not null default 'love-media' check (bucket_id = 'love-media'),
  object_path text not null unique,
  original_name text not null check (char_length(original_name) between 1 and 255),
  mime_type text not null check (mime_type like 'image/%' or mime_type like 'audio/%'),
  size_bytes bigint not null check (size_bytes between 1 and 15728640),
  visibility text not null default 'private' check (visibility in ('private', 'shared')),
  created_at timestamptz not null default now(),
  constraint media_assets_visibility_pair_check
    check ((visibility = 'private' and couple_id is null) or (visibility = 'shared' and couple_id is not null)),
  constraint media_assets_owner_path_check
    check (object_path like owner_id::text || '/' || profile_id::text || '/%')
);

create index media_assets_owner_created_idx
  on public.media_assets (owner_id, created_at desc);
create index media_assets_pair_created_idx
  on public.media_assets (couple_id, created_at desc)
  where visibility = 'shared';
create index media_assets_profile_idx
  on public.media_assets (profile_id);

alter table public.media_assets enable row level security;
grant select, insert, update, delete on public.media_assets to authenticated;

create policy media_assets_select_owner_or_shared
  on public.media_assets for select to authenticated
  using (
    owner_id = (select auth.uid())
    or (
      visibility = 'shared'
      and public.are_couple_members(owner_id, (select auth.uid()))
      and exists (
        select 1
        from public.couple_members member
        join public.couples couple on couple.id = member.couple_id
        where member.couple_id = media_assets.couple_id
          and member.user_id = (select auth.uid())
          and couple.status = 'active'
      )
    )
  );

create policy media_assets_insert_owner
  on public.media_assets for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.player_profiles profile
      where profile.id = media_assets.profile_id
        and profile.owner_id = (select auth.uid())
    )
    and bucket_id = 'love-media'
    and object_path like (select auth.uid())::text || '/' || profile_id::text || '/%'
    and size_bytes between 1 and 15728640
    and (mime_type like 'image/%' or mime_type like 'audio/%')
    and (
      (visibility = 'private' and couple_id is null)
      or (
        visibility = 'shared'
        and couple_id is not null
        and exists (
          select 1
          from public.couple_members member
          join public.couples couple on couple.id = member.couple_id
          where member.couple_id = media_assets.couple_id
            and member.user_id = (select auth.uid())
            and couple.status = 'active'
        )
      )
    )
  );

create policy media_assets_update_owner
  on public.media_assets for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.player_profiles profile
      where profile.id = media_assets.profile_id
        and profile.owner_id = (select auth.uid())
    )
    and bucket_id = 'love-media'
    and object_path like (select auth.uid())::text || '/' || profile_id::text || '/%'
    and (
      (visibility = 'private' and couple_id is null)
      or (
        visibility = 'shared'
        and couple_id is not null
        and exists (
          select 1
          from public.couple_members member
          join public.couples couple on couple.id = member.couple_id
          where member.couple_id = media_assets.couple_id
            and member.user_id = (select auth.uid())
            and couple.status = 'active'
        )
      )
    )
  );

create policy media_assets_delete_owner
  on public.media_assets for delete to authenticated
  using (owner_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('love-media', 'love-media', false, 15728640, array['image/*', 'audio/*'])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy love_media_insert_owner_folder
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'love-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.player_profiles profile
      where profile.id::text = (storage.foldername(name))[2]
        and profile.owner_id = (select auth.uid())
    )
  );

create policy love_media_select_owner_or_shared
  on storage.objects for select to authenticated
  using (
    bucket_id = 'love-media'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (
        select 1 from public.media_assets asset
        where asset.bucket_id = storage.objects.bucket_id
          and asset.object_path = storage.objects.name
          and asset.visibility = 'shared'
          and public.are_couple_members(asset.owner_id, (select auth.uid()))
      )
    )
  );

create policy love_media_delete_owner_folder
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'love-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
