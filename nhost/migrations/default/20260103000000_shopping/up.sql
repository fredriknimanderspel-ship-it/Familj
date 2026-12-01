-- Shopping list
create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid, -- filled automatically from x-hasura-user-id on insert
  item text not null,
  amount text not null default '',
  bought boolean not null default false,
  created_at timestamptz not null default now()
);
