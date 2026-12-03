-- Push-reminder settings on events.
-- reminder_enabled: yes/no. reminder_days_before: 0 = same day, 1-7 = N days prior.
-- reminder_sent_dates: occurrence dates (YYYY-MM-DD) already reminded, so each fires once.
alter table public.events add column if not exists reminder_enabled boolean not null default true;
alter table public.events add column if not exists reminder_days_before integer not null default 0;
alter table public.events add column if not exists reminder_sent_dates text[] not null default '{}';

-- Existing events: reminder YES + same day, except Handboll/Judo which get NO.
update public.events
set reminder_enabled = (lower(title) not like '%handboll%' and lower(title) not like '%judo%'),
    reminder_days_before = 0;
