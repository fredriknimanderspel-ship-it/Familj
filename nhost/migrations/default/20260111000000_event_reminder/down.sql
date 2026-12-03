alter table public.events drop column if exists reminder_sent_dates;
alter table public.events drop column if exists reminder_days_before;
alter table public.events drop column if exists reminder_enabled;
