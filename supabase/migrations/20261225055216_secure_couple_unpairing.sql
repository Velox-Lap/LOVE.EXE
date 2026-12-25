create or replace function private.leave_couple()
returns uuid
language plpgsql
security definer
set search_path to 'public', 'extensions'
set row_security to 'off'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_couple_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  perform pg_advisory_xact_lock(hashtext(v_user_id::text));

  select c.id into v_couple_id
  from public.couples c
  join public.couple_members m on m.couple_id = c.id
  where m.user_id = v_user_id
    and c.status = 'active'
  order by c.created_at desc
  limit 1
  for update of c;

  if v_couple_id is null then
    raise exception 'No active pair exists for this account';
  end if;

  update public.couples
  set status = 'closed', invite_code_hash = null
  where id = v_couple_id and status = 'active';

  return v_couple_id;
end;
$function$;

revoke all on function private.leave_couple() from public, anon, authenticated;
grant execute on function private.leave_couple() to authenticated;

create or replace function public.leave_couple()
returns uuid
language sql
set search_path to 'public', 'private'
as $function$
  select private.leave_couple();
$function$;

revoke all on function public.leave_couple() from public, anon;
grant execute on function public.leave_couple() to authenticated;
