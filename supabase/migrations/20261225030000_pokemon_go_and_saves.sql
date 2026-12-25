alter table public.version_groups add column supports_saves boolean not null default false;

update public.version_groups
set supports_saves = parent_id is null and slug not in ('champions', 'pokemon-go');

insert into public.version_groups (
  id, slug, name, generation_id, parent_id, sort_order, home_compatible, bank_compatible, supports_saves
)
select 100, 'pokemon-go', 'Pokémon GO', 7, null, 100, true, false, false
where exists (select 1 from public.generations where id = 7)
on conflict (id) do nothing;

insert into public.games (id, slug, name, version_group_id, sort_order)
select 100, 'pokemon-go', 'Pokémon GO', 100, 100
where exists (select 1 from public.version_groups where id = 100)
on conflict (id) do nothing;
