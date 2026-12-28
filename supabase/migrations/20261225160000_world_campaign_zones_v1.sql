-- Multi-zone co-op campaign. Existing Signal Garden progress is copied forward.
alter table public.couple_world_players
  drop constraint if exists couple_world_players_zone_id_check;
alter table public.couple_world_players
  add constraint couple_world_players_zone_id_check
  check (zone_id in ('signal-garden', 'neon-ruins', 'aurora-archive'));

create table public.couple_world_zone_state (
  couple_id uuid not null references public.couples(id) on delete cascade,
  zone_id text not null check (zone_id in ('signal-garden', 'neon-ruins', 'aurora-archive')),
  collected_items text[] not null default '{}'::text[],
  quest_complete boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (couple_id, zone_id),
  constraint couple_world_zone_items_valid
    check (collected_items <@ array[
      'memory-shard','signal-core','dream-fragment',
      'rust-key','neon-chip','echo-fragment',
      'archive-key','aurora-core','star-map','cipher-seal'
    ]::text[])
);

create index couple_world_zone_state_updated_idx
  on public.couple_world_zone_state(couple_id, updated_at desc);

alter table public.couple_world_zone_state enable row level security;
grant select on public.couple_world_zone_state to authenticated;

create policy couple_world_zone_state_select_active_members
  on public.couple_world_zone_state for select to authenticated
  using (
    exists (
      select 1 from public.couple_members member
      join public.couples couple on couple.id = member.couple_id
      where member.couple_id = couple_world_zone_state.couple_id
        and member.user_id = (select auth.uid())
        and couple.status = 'active'
    )
  );

insert into public.couple_world_zone_state (couple_id, zone_id, collected_items, quest_complete, updated_at)
select couple_id, 'signal-garden', collected_fragments, false, updated_at
from public.couple_world_state
on conflict (couple_id, zone_id) do nothing;

create or replace function private.collect_couple_world_item(
  p_couple_id uuid,
  p_zone_id text,
  p_item_id text
)
returns text[]
language plpgsql
security definer
set search_path to 'public', 'extensions'
set row_security to 'off'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_collected text[];
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_zone_id is null or p_item_id is null then raise exception 'Zone and item are required'; end if;
  if p_zone_id not in ('signal-garden','neon-ruins','aurora-archive') then raise exception 'Unknown world zone'; end if;
  if not (
    (p_zone_id = 'signal-garden' and p_item_id in ('memory-shard','signal-core','dream-fragment'))
    or (p_zone_id = 'neon-ruins' and p_item_id in ('rust-key','neon-chip','echo-fragment'))
    or (p_zone_id = 'aurora-archive' and p_item_id in ('archive-key','aurora-core','star-map','cipher-seal'))
  ) then raise exception 'Item does not belong to this zone'; end if;
  if not exists (
    select 1 from public.couple_members member
    join public.couples couple on couple.id = member.couple_id
    where member.couple_id = p_couple_id
      and member.user_id = v_user_id
      and couple.status = 'active'
  ) then raise exception 'Active pair membership required'; end if;
  if p_zone_id = 'neon-ruins' and not exists (
    select 1 from public.couple_world_zone_state
    where couple_id = p_couple_id and zone_id = 'signal-garden' and quest_complete
  ) then raise exception 'Restore the Signal Garden before entering the Neon Ruins'; end if;
  if p_zone_id = 'aurora-archive' and not exists (
    select 1 from public.couple_world_zone_state
    where couple_id = p_couple_id and zone_id = 'neon-ruins' and quest_complete
  ) then raise exception 'Wake the Neon Relay before entering the Aurora Archive'; end if;

  insert into public.couple_world_zone_state (couple_id, zone_id, collected_items)
  values (p_couple_id, p_zone_id, array[p_item_id]::text[])
  on conflict (couple_id, zone_id) do update
    set collected_items = case
      when p_item_id = any(public.couple_world_zone_state.collected_items)
        then public.couple_world_zone_state.collected_items
      else array_append(public.couple_world_zone_state.collected_items, p_item_id)
    end,
    updated_at = now()
  returning collected_items into v_collected;
  return v_collected;
end;
$function$;

create or replace function private.complete_couple_world_quest(
  p_couple_id uuid,
  p_zone_id text
)
returns boolean
language plpgsql
security definer
set search_path to 'public', 'extensions'
set row_security to 'off'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_collected text[];
  v_required text[];
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_zone_id is null or p_zone_id not in ('signal-garden','neon-ruins','aurora-archive') then
    raise exception 'Unknown world zone';
  end if;
  if not exists (
    select 1 from public.couple_members member
    join public.couples couple on couple.id = member.couple_id
    where member.couple_id = p_couple_id
      and member.user_id = v_user_id
      and couple.status = 'active'
  ) then raise exception 'Active pair membership required'; end if;

  if p_zone_id = 'neon-ruins' and not exists (
    select 1 from public.couple_world_zone_state
    where couple_id = p_couple_id and zone_id = 'signal-garden' and quest_complete
  ) then raise exception 'Restore the Signal Garden first'; end if;
  if p_zone_id = 'aurora-archive' and not exists (
    select 1 from public.couple_world_zone_state
    where couple_id = p_couple_id and zone_id = 'neon-ruins' and quest_complete
  ) then raise exception 'Wake the Neon Relay first'; end if;

  v_required := case p_zone_id
    when 'signal-garden' then array['memory-shard','signal-core','dream-fragment']::text[]
    when 'neon-ruins' then array['rust-key','neon-chip','echo-fragment']::text[]
    when 'aurora-archive' then array['archive-key','aurora-core','star-map','cipher-seal']::text[]
  end;

  select collected_items into v_collected
  from public.couple_world_zone_state
  where couple_id = p_couple_id and zone_id = p_zone_id
  for update;
  if v_collected is null or not (v_required <@ v_collected) then
    raise exception 'Recover every item in this zone before completing its quest';
  end if;

  update public.couple_world_zone_state
  set quest_complete = true, updated_at = now()
  where couple_id = p_couple_id and zone_id = p_zone_id;
  return true;
end;
$function$;

revoke all on function private.collect_couple_world_item(uuid,text,text) from public, anon, authenticated;
grant execute on function private.collect_couple_world_item(uuid,text,text) to authenticated;
revoke all on function private.complete_couple_world_quest(uuid,text) from public, anon, authenticated;
grant execute on function private.complete_couple_world_quest(uuid,text) to authenticated;

create or replace function public.collect_couple_world_item(p_couple_id uuid, p_zone_id text, p_item_id text)
returns text[]
language sql
set search_path to 'public', 'private'
as $function$
  select private.collect_couple_world_item(p_couple_id, p_zone_id, p_item_id);
$function$;

create or replace function public.complete_couple_world_quest(p_couple_id uuid, p_zone_id text)
returns boolean
language sql
set search_path to 'public', 'private'
as $function$
  select private.complete_couple_world_quest(p_couple_id, p_zone_id);
$function$;

revoke all on function public.collect_couple_world_item(uuid,text,text) from public, anon;
grant execute on function public.collect_couple_world_item(uuid,text,text) to authenticated;
revoke all on function public.complete_couple_world_quest(uuid,text) from public, anon;
grant execute on function public.complete_couple_world_quest(uuid,text) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'couple_world_zone_state'
  ) then
    alter publication supabase_realtime add table public.couple_world_zone_state;
  end if;
end $$;
