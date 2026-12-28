create table if not exists public.couple_messages (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists couple_messages_couple_created_idx on public.couple_messages(couple_id,created_at);

alter table public.couple_messages enable row level security;
drop policy if exists couple_messages_select_pair on public.couple_messages;
create policy couple_messages_select_pair on public.couple_messages for select to authenticated
using (
  exists (select 1 from public.couple_members m where m.couple_id=couple_messages.couple_id and m.user_id=(select auth.uid()))
  and exists (select 1 from public.couples c where c.id=couple_messages.couple_id and c.status='active')
);
drop policy if exists couple_messages_insert_member on public.couple_messages;
create policy couple_messages_insert_member on public.couple_messages for insert to authenticated
with check (
  sender_id=(select auth.uid())
  and exists (select 1 from public.couple_members m where m.couple_id=couple_messages.couple_id and m.user_id=(select auth.uid()))
  and exists (select 1 from public.couples c where c.id=couple_messages.couple_id and c.status='active')
);
drop policy if exists couple_messages_delete_sender on public.couple_messages;
create policy couple_messages_delete_sender on public.couple_messages for delete to authenticated
using (sender_id=(select auth.uid()));

revoke all on public.couple_messages from anon, public;
grant select,insert,delete on public.couple_messages to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public' and tablename='couple_messages'
  ) then
    alter publication supabase_realtime add table public.couple_messages;
  end if;
end $$;
