-- FamilyPlanner schema for Nhost (Postgres / Hasura).
-- Permissions are NOT set here; they live in Hasura metadata
-- (nhost/metadata/databases/default/tables/tables.yaml) for role "user".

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
  currency text not null default 'NOK',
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
