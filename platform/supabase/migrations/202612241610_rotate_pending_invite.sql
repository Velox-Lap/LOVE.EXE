create or replace function public.rotate_couple_invite(p_invite_code text)
returns uuid language plpgsql security definer set search_path = public, extensions set row_security = off
as $$
declare v_user_id uuid := auth.uid(); v_couple_id uuid;
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_invite_code is null or p_invite_code !~ '^[a-f0-9]{32}$' then raise exception 'Invalid invite token'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user_id::text));
  select c.id into v_couple_id
  from public.couples c join public.couple_members m on m.couple_id=c.id
  where c.created_by=v_user_id and c.status='pending'
  group by c.id having count(m.user_id)=1
  for update of c;
  if v_couple_id is null then raise exception 'No pending invite can be renewed'; end if;
  update public.couples set invite_code_hash=encode(extensions.digest(convert_to(p_invite_code,'UTF8'),'sha256'),'hex') where id=v_couple_id;
  return v_couple_id;
end;
$$;
revoke all on function public.rotate_couple_invite(text) from public;
grant execute on function public.rotate_couple_invite(text) to authenticated;
