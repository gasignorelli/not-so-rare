-- Not So Rare — community suggestions with verification.
-- Run in the Supabase SQL editor (or `supabase db push`). Then add yourself as admin:
--   insert into public.admins (user_id) select id from auth.users where email = 'you@example.com';

create extension if not exists pgcrypto;

do $$ begin
  create type public.suggestion_kind as enum ('org', 'ctr', 'per');   -- association, centre, person
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.suggestion_status as enum ('pending', 'verified', 'hidden');
exception when duplicate_object then null; end $$;

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.suggestions (
  id uuid primary key default gen_random_uuid(),
  kind public.suggestion_kind not null,
  orpha integer not null check (orpha > 0),
  name text not null check (char_length(name) between 2 and 200),
  country text check (country is null or char_length(country) <= 60),
  url text check (url is null or url ~ '^https://[^\s"<>]+$'),
  email text check (email is null or email ~ '^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$'),
  description text check (description is null or char_length(description) <= 400),
  source_url text check (source_url is null or source_url ~ '^https://[^\s"<>]+$'),
  consent boolean not null default false,
  status public.suggestion_status not null default 'pending',
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  reviewed_by uuid references auth.users (id),
  reviewed_at timestamptz,
  -- a person can only be suggested with a public source and the sender's confirmation
  constraint person_needs_source check (kind <> 'per' or (source_url is not null and consent))
);
create index if not exists suggestions_orpha_idx on public.suggestions (orpha);
create index if not exists suggestions_status_idx on public.suggestions (status);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- at most 20 suggestions per person per day
create or replace function public.limit_suggestions() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.suggestions where created_by = new.created_by and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Too many suggestions today';
  end if;
  return new;
end $$;
drop trigger if exists suggestions_rate on public.suggestions;
create trigger suggestions_rate before insert on public.suggestions for each row execute function public.limit_suggestions();

alter table public.suggestions enable row level security;
alter table public.admins enable row level security;

-- Everyone (signed in or not) sees associations and centres that are not hidden,
-- and people only once verified. Senders see their own; admins see everything.
drop policy if exists "read suggestions" on public.suggestions;
create policy "read suggestions" on public.suggestions for select using (
  (kind <> 'per' and status <> 'hidden') or status = 'verified' or created_by = auth.uid() or public.is_admin()
);

-- Signed-in people add their own suggestions, always as pending.
drop policy if exists "insert own pending" on public.suggestions;
create policy "insert own pending" on public.suggestions for insert to authenticated with check (
  created_by = auth.uid() and status = 'pending' and reviewed_by is null and reviewed_at is null
);

-- Only admins change status or delete.
drop policy if exists "admins update" on public.suggestions;
create policy "admins update" on public.suggestions for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins delete" on public.suggestions;
create policy "admins delete" on public.suggestions for delete to authenticated using (public.is_admin());

drop policy if exists "see own admin row" on public.admins;
create policy "see own admin row" on public.admins for select to authenticated using (user_id = auth.uid());
