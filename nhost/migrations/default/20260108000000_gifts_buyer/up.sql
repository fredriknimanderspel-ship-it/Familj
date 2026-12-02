-- Free-text "who is buying this gift" on gift list entries
alter table public.gifts
  add column if not exists buyer text not null default '';
