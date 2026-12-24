create table public.balls (
  id smallint primary key,
  slug text not null unique,
  name text not null,
  is_hisuian boolean not null default false,
  sort_order integer not null
);

alter table public.balls enable row level security;

create policy "Reference data is readable by everyone" on public.balls for select using (true);

grant select on public.balls to anon, authenticated;
