-- FamilyPlanner: ALL tables in one script (safe to re-run).
-- Paste this whole file into the Hasura console SQL tab and press Run.
-- Source: nhost/migrations/default/*/up.sql (in order).

-- 1) base tables: events, people, gifts, gift_budgets
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid, -- filled automatically from x-hasura-user-id on insert
  title text not null,
  description text not null default '',
  start timestamptz not null,
  "end" timestamptz,
  all_day boolean not null default false,
  category text not null default 'family',
  created_at timestamptz not null default now()
);

create table if not exists public.people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  name text not null,
  birth_date date not null,
  relation text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.gifts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  person_id uuid references public.people (id) on delete cascade,
  year integer not null,
  title text not null,
  link text not null default '',
  price numeric(10, 2) not null default 0,
  currency text not null default 'SEK',
  status text not null default 'idea', -- idea | ordered | bought | wrapped
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.gift_budgets (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people (id) on delete cascade,
  year integer not null,
  amount numeric(10, 2) not null default 0,
  created_at timestamptz not null default now(),
  constraint gift_budgets_person_id_year_key unique (person_id, year)
);

-- 2) events v2: gifts, members, responsible, recurrence, occurrence overrides
alter table public.events add column if not exists gift boolean not null default false;
alter table public.events add column if not exists member_ids uuid[] not null default '{}';
alter table public.events add column if not exists responsible text;
alter table public.events add column if not exists recurrence text; -- null = one-off, else JSON rule
alter table public.events add column if not exists parent_id uuid references public.events (id) on delete cascade;
alter table public.events add column if not exists occurrence_date date;

-- 3) shopping list
create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  item text not null,
  amount text not null default '',
  bought boolean not null default false,
  created_at timestamptz not null default now()
);

-- 4) secret list (private per user — see permissions note)
create table if not exists public.secret_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  person_id uuid,
  title text not null,
  link text not null default '',
  price numeric not null default 0,
  currency text not null default 'SEK',
  status text not null default 'idea',
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- 5) pin items that always stay on the shopping list
alter table public.shopping_items
  add column if not exists pinned boolean not null default false;

-- 6) people flagged as selectable "responsible" (pinned to top of Birthdays list)
alter table public.people
  add column if not exists responsible boolean not null default false;

-- 7) shared app to-do list
create table if not exists public.todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  text text not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

-- 8) free-text "who is buying this gift"
alter table public.gifts
  add column if not exists buyer text not null default '';

-- 9) web push subscriptions (one row per device), owned by the user
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- 10) recipes (shared list; list shows name + type, all fields editable)
create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  name text not null,
  description text not null default '',
  type text not null default 'weekday', -- weekday | cooking | festive
  season text not null default '',
  link text not null default '',
  created_at timestamptz not null default now()
);

-- 11) push reminder settings on events (yes/no + same day or 1-7 days before)
alter table public.events add column if not exists reminder_enabled boolean not null default true;
alter table public.events add column if not exists reminder_days_before integer not null default 0;
alter table public.events add column if not exists reminder_sent_dates text[] not null default '{}';
-- existing events: yes + same day, except Handboll/Judo -> no
update public.events
set reminder_enabled = (lower(title) not like '%handboll%' and lower(title) not like '%judo%'),
    reminder_days_before = 0;
