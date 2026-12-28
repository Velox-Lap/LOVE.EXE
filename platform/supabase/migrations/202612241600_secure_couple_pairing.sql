create or replace function public.get_my_couple_status()
returns table(couple_id uuid, status text, member_count integer)
language sql
stable
security definer
set search_path = public
set row_security = off
as $$
  select c.id, c.status, count(m.user_id)::integer
  from public.couples c
  join public.couple_members m on m.couple_id = c.id
  where m.user_id = auth.uid()
  group by c.id, c.status
  order by c.created_at desc
  limit 1;
$$;
revoke all on function public.get_my_couple_status() from public;
grant execute on function public.get_my_couple_status() to authenticated;
