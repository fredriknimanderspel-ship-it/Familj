-- Events v2: gifts, members, responsible, recurrence, single-occurrence overrides
alter table public.events add column if not exists gift boolean not null default false;
alter table public.events add column if not exists member_ids uuid[] not null default '{}';
alter table public.events add column if not exists responsible text;
alter table public.events add column if not exists recurrence text; -- null = one-off, else JSON rule
alter table public.events add column if not exists parent_id uuid references public.events (id) on delete cascade;
alter table public.events add column if not exists occurrence_date date; -- set when parent_id is set (override of one occurrence)
