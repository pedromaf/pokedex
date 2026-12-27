alter table public.saves add column last_opened_at timestamptz;

update public.saves set last_opened_at = created_at;

alter table public.saves
  alter column last_opened_at set default now(),
  alter column last_opened_at set not null;
