-- Recipes: shared list; the list shows name + type, all fields editable
create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid, -- filled automatically from x-hasura-user-id on insert
  name text not null,
  description text not null default '',
  type text not null default 'weekday', -- weekday | cooking | festive
  season text not null default '', -- optional, e.g. "Summer", "Christmas"
  link text not null default '', -- link to recipe website
  created_at timestamptz not null default now()
);
