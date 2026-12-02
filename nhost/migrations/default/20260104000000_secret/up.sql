-- Secret list: private per-user gift ideas (NOT shared).
-- Permissions restrict rows to the owner (user_id = x-hasura-user-id),
-- and the Secret page in the app is additionally gated behind the
-- user's login password.
create table if not exists public.secret_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid, -- filled automatically from x-hasura-user-id on insert
  person_id uuid, -- optional: who the idea is for (people.id)
  title text not null,
  link text not null default '',
  price numeric not null default 0,
  currency text not null default 'SEK',
  status text not null default 'idea', -- idea | ordered | bought | wrapped
  notes text not null default '',
  created_at timestamptz not null default now()
);
