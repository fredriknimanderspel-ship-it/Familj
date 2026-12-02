-- People flagged as selectable "responsible" (pinned to top of the Birthdays list)
alter table public.people
  add column if not exists responsible boolean not null default false;
