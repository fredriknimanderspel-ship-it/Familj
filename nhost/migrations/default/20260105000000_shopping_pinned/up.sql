-- Pin items that should always stay on the shopping list
alter table public.shopping_items
  add column if not exists pinned boolean not null default false;
