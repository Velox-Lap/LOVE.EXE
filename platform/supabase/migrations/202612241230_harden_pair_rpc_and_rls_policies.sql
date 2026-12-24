create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

alter function public.are_couple_members(uuid,uuid) set schema private;
alter function public.create_couple_invite(text) set schema private;
alter function public.join_couple_invite(text) set schema private;
alter function public.rotate_couple_invite(text) set schema private;
alter function public.get_my_couple_status() set schema private;

grant execute on function private.are_couple_members(uuid,uuid) to authenticated;
grant execute on function private.create_couple_invite(text) to authenticated;
grant execute on function private.join_couple_invite(text) to authenticated;
grant execute on function private.rotate_couple_invite(text) to authenticated;
grant execute on function private.get_my_couple_status() to authenticated;
revoke all on function private.are_couple_members(uuid,uuid) from public, anon;
revoke all on function private.create_couple_invite(text) from public, anon;
revoke all on function private.join_couple_invite(text) from public, anon;
revoke all on function private.rotate_couple_invite(text) from public, anon;
revoke all on function private.get_my_couple_status() from public, anon;

create or replace function public.are_couple_members(p_user_a uuid,p_user_b uuid)
returns boolean language sql stable security invoker set search_path=public,private
as $$ select private.are_couple_members(p_user_a,p_user_b); $$;
create or replace function public.create_couple_invite(p_invite_code text)
returns uuid language sql security invoker set search_path=public,private
as $$ select private.create_couple_invite(p_invite_code); $$;
create or replace function public.join_couple_invite(p_invite_code text)
returns uuid language sql security invoker set search_path=public,private
as $$ select private.join_couple_invite(p_invite_code); $$;
create or replace function public.rotate_couple_invite(p_invite_code text)
returns uuid language sql security invoker set search_path=public,private
as $$ select private.rotate_couple_invite(p_invite_code); $$;
create or replace function public.get_my_couple_status()
returns table(couple_id uuid,status text,member_count integer)
language sql stable security invoker set search_path=public,private
as $$ select * from private.get_my_couple_status(); $$;

revoke all on function public.are_couple_members(uuid,uuid) from public,anon;
revoke all on function public.create_couple_invite(text) from public,anon;
revoke all on function public.join_couple_invite(text) from public,anon;
revoke all on function public.rotate_couple_invite(text) from public,anon;
revoke all on function public.get_my_couple_status() from public,anon;
grant execute on function public.are_couple_members(uuid,uuid) to authenticated;
grant execute on function public.create_couple_invite(text) to authenticated;
grant execute on function public.join_couple_invite(text) to authenticated;
grant execute on function public.rotate_couple_invite(text) to authenticated;
grant execute on function public.get_my_couple_status() to authenticated;

drop policy if exists couple_members_select_pair on public.couple_members;
drop policy if exists couple_members_select_self on public.couple_members;
create policy couple_members_select_visible on public.couple_members for select to authenticated
using (user_id=(select auth.uid()) or public.are_couple_members(user_id,(select auth.uid())));

drop policy if exists profiles_select_couple_member on public.player_profiles;
drop policy if exists profiles_select_own on public.player_profiles;
create policy profiles_select_visible on public.player_profiles for select to authenticated
using (owner_id=(select auth.uid()) or public.are_couple_members(owner_id,(select auth.uid())));

drop policy if exists memories_select_shared_pair on public.memories;
drop policy if exists memories_select_own on public.memories;
create policy memories_select_visible on public.memories for select to authenticated
using (owner_id=(select auth.uid()) or (visibility='shared' and public.are_couple_members(owner_id,(select auth.uid()))));

drop policy if exists answers_select_shared_pair on public.question_answers;
drop policy if exists answers_select_own on public.question_answers;
create policy answers_select_visible on public.question_answers for select to authenticated
using (owner_id=(select auth.uid()) or (visibility='shared' and public.are_couple_members(owner_id,(select auth.uid()))));

create index if not exists couples_created_by_idx on public.couples(created_by);
create index if not exists daily_activity_owner_idx on public.daily_activity(owner_id);
create index if not exists player_collectibles_collectible_idx on public.player_collectibles(collectible_id);
create index if not exists player_collectibles_owner_idx on public.player_collectibles(owner_id);
create index if not exists question_answers_question_idx on public.question_answers(question_id);
