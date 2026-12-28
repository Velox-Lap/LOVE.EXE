create or replace function private.get_my_couple_status()
returns table(couple_id uuid,status text,member_count integer)
language sql stable security definer set search_path=public set row_security=off
as $$
  select c.id, c.status,
    (select count(*)::integer from public.couple_members all_members where all_members.couple_id=c.id) as member_count
  from public.couples c
  join public.couple_members mine on mine.couple_id=c.id
  where mine.user_id=auth.uid()
  order by c.created_at desc
  limit 1;
$$;
revoke all on function private.get_my_couple_status() from public,anon;
grant execute on function private.get_my_couple_status() to authenticated;
