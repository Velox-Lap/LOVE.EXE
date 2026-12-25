create extension if not exists pgcrypto with schema extensions;

create table if not exists public.player_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 32),
  avatar_key text not null default 'star',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists player_profiles_owner_idx on public.player_profiles(owner_id);

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid references public.player_profiles(id) on delete set null,
  title text not null check (char_length(title) between 1 and 80),
  body text not null check (char_length(body) <= 5000),
  category text not null default 'journal',
  visibility text not null default 'private' check (visibility in ('private','shared')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists memories_owner_created_idx on public.memories(owner_id, created_at desc);
create index if not exists memories_profile_idx on public.memories(profile_id);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  category text not null,
  prompt text not null,
  answer_type text not null check (answer_type in ('text','single_choice','multi_choice','scale','ranking')),
  options jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.question_answers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.player_profiles(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  answer jsonb not null,
  visibility text not null default 'private' check (visibility in ('private','shared')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(profile_id, question_id)
);

create index if not exists question_answers_owner_idx on public.question_answers(owner_id);

create table if not exists public.couples (
  id uuid primary key default gen_random_uuid(),
  invite_code_hash text unique,
  created_by uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','active','closed')),
  created_at timestamptz not null default now()
);

create table if not exists public.couple_members (
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (couple_id, user_id)
);

create index if not exists couple_members_user_idx on public.couple_members(user_id);

create table if not exists public.collectible_catalog (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  rarity text not null default 'common' check (rarity in ('common','rare','epic','legendary')),
  metadata jsonb not null default '{}'::jsonb,
  is_active boolean not null default true
);

create table if not exists public.player_collectibles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.player_profiles(id) on delete cascade,
  collectible_id uuid not null references public.collectible_catalog(id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  unique(profile_id, collectible_id)
);

create table if not exists public.daily_activity (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.player_profiles(id) on delete cascade,
  activity_date date not null default current_date,
  activity_type text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique(profile_id, activity_date, activity_type)
);

alter table public.player_profiles enable row level security;
alter table public.memories enable row level security;
alter table public.questions enable row level security;
alter table public.question_answers enable row level security;
alter table public.couples enable row level security;
alter table public.couple_members enable row level security;
alter table public.collectible_catalog enable row level security;
alter table public.player_collectibles enable row level security;
alter table public.daily_activity enable row level security;

create policy "profiles_select_own" on public.player_profiles for select to authenticated using (owner_id = (select auth.uid()));
create policy "profiles_insert_own" on public.player_profiles for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "profiles_update_own" on public.player_profiles for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "profiles_delete_own" on public.player_profiles for delete to authenticated using (owner_id = (select auth.uid()));

create policy "memories_select_own" on public.memories for select to authenticated using (owner_id = (select auth.uid()));
create policy "memories_insert_own" on public.memories for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "memories_update_own" on public.memories for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "memories_delete_own" on public.memories for delete to authenticated using (owner_id = (select auth.uid()));

create policy "questions_read_active" on public.questions for select to authenticated using (is_active = true);

create policy "answers_select_own" on public.question_answers for select to authenticated using (owner_id = (select auth.uid()));
create policy "answers_insert_own" on public.question_answers for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "answers_update_own" on public.question_answers for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "answers_delete_own" on public.question_answers for delete to authenticated using (owner_id = (select auth.uid()));

create policy "couples_select_member" on public.couples for select to authenticated using (
  exists (select 1 from public.couple_members m where m.couple_id = id and m.user_id = (select auth.uid()))
);
create policy "couples_insert_creator" on public.couples for insert to authenticated with check (created_by = (select auth.uid()));
create policy "couple_members_select_self" on public.couple_members for select to authenticated using (user_id = (select auth.uid()));

create policy "collectible_catalog_read_active" on public.collectible_catalog for select to authenticated using (is_active = true);
create policy "player_collectibles_select_own" on public.player_collectibles for select to authenticated using (owner_id = (select auth.uid()));
create policy "player_collectibles_insert_own" on public.player_collectibles for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "daily_activity_select_own" on public.daily_activity for select to authenticated using (owner_id = (select auth.uid()));
create policy "daily_activity_insert_own" on public.daily_activity for insert to authenticated with check (owner_id = (select auth.uid()));

grant select, insert, update, delete on public.player_profiles to authenticated;
grant select, insert, update, delete on public.memories to authenticated;
grant select on public.questions to authenticated;
grant select, insert, update, delete on public.question_answers to authenticated;
grant select, insert on public.couples to authenticated;
grant select on public.couple_members to authenticated;
grant select on public.collectible_catalog to authenticated;
grant select, insert on public.player_collectibles to authenticated;
grant select, insert on public.daily_activity to authenticated;
