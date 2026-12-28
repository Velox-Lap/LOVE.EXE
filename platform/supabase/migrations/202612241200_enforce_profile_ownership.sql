drop policy if exists "memories_insert_own" on public.memories;
drop policy if exists "memories_update_own" on public.memories;
create policy "memories_insert_own" on public.memories for insert to authenticated
with check (
  owner_id = (select auth.uid()) and
  (profile_id is null or exists (
    select 1 from public.player_profiles p where p.id = profile_id and p.owner_id = (select auth.uid())
  ))
);
create policy "memories_update_own" on public.memories for update to authenticated
using (owner_id = (select auth.uid()))
with check (
  owner_id = (select auth.uid()) and
  (profile_id is null or exists (
    select 1 from public.player_profiles p where p.id = profile_id and p.owner_id = (select auth.uid())
  ))
);

drop policy if exists "answers_insert_own" on public.question_answers;
drop policy if exists "answers_update_own" on public.question_answers;
create policy "answers_insert_own" on public.question_answers for insert to authenticated
with check (
  owner_id = (select auth.uid()) and
  exists (select 1 from public.player_profiles p where p.id = profile_id and p.owner_id = (select auth.uid()))
);
create policy "answers_update_own" on public.question_answers for update to authenticated
using (owner_id = (select auth.uid()))
with check (
  owner_id = (select auth.uid()) and
  exists (select 1 from public.player_profiles p where p.id = profile_id and p.owner_id = (select auth.uid()))
);

drop policy if exists "player_collectibles_insert_own" on public.player_collectibles;
create policy "player_collectibles_insert_own" on public.player_collectibles for insert to authenticated
with check (
  owner_id = (select auth.uid()) and
  exists (select 1 from public.player_profiles p where p.id = profile_id and p.owner_id = (select auth.uid()))
);

drop policy if exists "daily_activity_insert_own" on public.daily_activity;
create policy "daily_activity_insert_own" on public.daily_activity for insert to authenticated
with check (
  owner_id = (select auth.uid()) and
  exists (select 1 from public.player_profiles p where p.id = profile_id and p.owner_id = (select auth.uid()))
);
