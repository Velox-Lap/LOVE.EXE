create table public.couple_world_state (
  couple_id uuid primary key references public.couples(id) on delete cascade,
  zone_id text not null default 'signal-garden' check (zone_id = 'signal-garden'),
  collected_fragments text[] not null default '{}'::text[],
  updated_at timestamptz not null default now(),
  constraint couple_world_fragments_valid
    check (collected_fragments <@ array['memory-shard','signal-core','dream-fragment']::text[])
);

create table public.couple_world_players (
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.player_profiles(id) on delete cascade,
  zone_id text not null default 'signal-garden' check (zone_id = 'signal-garden'),
  x integer not null check (x between 0 and 11),
  y integer not null check (y between 0 and 7),
  updated_at timestamptz not null default now(),
  primary key (couple_id, user_id)
);

create index couple_world_players_profile_idx on public.couple_world_players(profile_id);
create index couple_world_players_updated_idx on public.couple_world_players(couple_id, updated_at desc);

alter table public.couple_world_state enable row level security;
alter table public.couple_world_players enable row level security;
grant select on public.couple_world_state to authenticated;
grant select, insert, update, delete on public.couple_world_players to authenticated;

create policy couple_world_state_select_active_members
  on public.couple_world_state for select to authenticated
  using (
    exists (
      select 1 from public.couple_members member
      join public.couples couple on couple.id = member.couple_id
      where member.couple_id = couple_world_state.couple_id
        and member.user_id = (select auth.uid())
        and couple.status = 'active'
    )
  );

create policy couple_world_players_select_active_members
  on public.couple_world_players for select to authenticated
  using (
    exists (
      select 1 from public.couple_members member
      join public.couples couple on couple.id = member.couple_id
      where member.couple_id = couple_world_players.couple_id
        and member.user_id = (select auth.uid())
        and couple.status = 'active'
    )
  );

create policy couple_world_players_insert_self
  on public.couple_world_players for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.couple_members member
      join public.couples couple on couple.id = member.couple_id
      join public.player_profiles profile on profile.id = couple_world_players.profile_id
      where member.couple_id = couple_world_players.couple_id
        and member.user_id = (select auth.uid())
        and couple.status = 'active'
        and profile.owner_id = (select auth.uid())
    )
  );

create policy couple_world_players_update_self
  on public.couple_world_players for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.couple_members member
      join public.couples couple on couple.id = member.couple_id
      join public.player_profiles profile on profile.id = couple_world_players.profile_id
      where member.couple_id = couple_world_players.couple_id
        and member.user_id = (select auth.uid())
        and couple.status = 'active'
        and profile.owner_id = (select auth.uid())
    )
  );

create policy couple_world_players_delete_self
  on public.couple_world_players for delete to authenticated
  using (user_id = (select auth.uid()));

create or replace function private.collect_couple_world_fragment(p_couple_id uuid, p_fragment_id text)
returns text[]
language plpgsql security definer
set search_path to 'public', 'extensions'
set row_security to 'off'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_collected text[];
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_fragment_id not in ('memory-shard','signal-core','dream-fragment') then raise exception 'Unknown world fragment'; end if;
  if not exists (
    select 1 from public.couple_members member
    join public.couples couple on couple.id = member.couple_id
    where member.couple_id = p_couple_id and member.user_id = v_user_id and couple.status = 'active'
  ) then raise exception 'Active pair membership required'; end if;
  insert into public.couple_world_state (couple_id, zone_id, collected_fragments)
  values (p_couple_id, 'signal-garden', array[p_fragment_id]::text[])
  on conflict (couple_id) do update
    set collected_fragments = case
      when p_fragment_id = any(public.couple_world_state.collected_fragments) then public.couple_world_state.collected_fragments
      else array_append(public.couple_world_state.collected_fragments, p_fragment_id)
    end,
    updated_at = now()
  returning collected_fragments into v_collected;
  return v_collected;
end;
$function$;

revoke all on function private.collect_couple_world_fragment(uuid,text) from public, anon, authenticated;
grant execute on function private.collect_couple_world_fragment(uuid,text) to authenticated;

create or replace function public.collect_couple_world_fragment(p_couple_id uuid, p_fragment_id text)
returns text[]
language sql
set search_path to 'public', 'private'
as $function$
  select private.collect_couple_world_fragment(p_couple_id, p_fragment_id);
$function$;

revoke all on function public.collect_couple_world_fragment(uuid,text) from public, anon;
grant execute on function public.collect_couple_world_fragment(uuid,text) to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='couple_world_state') then
    alter publication supabase_realtime add table public.couple_world_state;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='couple_world_players') then
    alter publication supabase_realtime add table public.couple_world_players;
  end if;
end $$;
