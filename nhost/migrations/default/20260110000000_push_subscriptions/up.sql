-- Web push subscriptions (one row per device/browser), owned by the user
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid, -- filled automatically from x-hasura-user-id on insert
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
