-- Shared app to-do list (ideas / things to update or add in the app)
create table if not exists public.todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid, -- filled automatically from x-hasura-user-id on insert
  text text not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);
