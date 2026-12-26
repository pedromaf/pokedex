create table public.game_balls (
  version_group_id smallint not null references public.version_groups (id),
  ball_id smallint not null references public.balls (id),
  primary key (version_group_id, ball_id)
);

alter table public.game_balls enable row level security;

create policy "Reference data is readable by everyone" on public.game_balls for select using (true);

grant select on public.game_balls to anon, authenticated;

alter table public.version_groups add column substitute_ball_id smallint references public.balls (id);

create or replace function public.owned_pokemon_origin_dex_check()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.origin_pokedex_id is not null and not exists (
    select 1
    from public.forms f
    join public.pokedex_entries e on e.species_id = f.species_id
    where f.id = new.form_id and e.pokedex_id = new.origin_pokedex_id
  ) then
    raise exception 'The origin dex must list the species'
      using errcode = 'P0001', hint = 'origin_dex_mismatch';
  end if;
  return new;
end;
$$;

create or replace function public.owned_pokemon_home_origin_dex()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.box_id is not null and new.origin_pokedex_id is null and exists (
    select 1
    from public.boxes b
    join public.storages s on s.id = b.storage_id
    where b.id = new.box_id and s.kind in ('home', 'bank')
  ) then
    new.origin_dex_national = true;
  end if;
  return new;
end;
$$;

create trigger owned_pokemon_home_origin_dex
before insert or update of box_id, origin_pokedex_id, origin_dex_national on public.owned_pokemon
for each row execute function public.owned_pokemon_home_origin_dex();

update public.owned_pokemon o
set origin_dex_national = true
from public.boxes b
join public.storages s on s.id = b.storage_id
where b.id = o.box_id and s.kind in ('home', 'bank') and o.origin_pokedex_id is null and not o.origin_dex_national;
