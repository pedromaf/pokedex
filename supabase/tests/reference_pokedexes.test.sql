begin;

select plan(11);

select results_eq(
  $$
    select p.slug, count(*)::int
    from public.pokedexes p
    join public.pokedex_entries e on e.pokedex_id = p.id
    where p.slug in ('paldea', 'kitakami', 'blueberry', 'galar', 'hisui', 'letsgo-kanto', 'original-sinnoh', 'bdsp-national')
    group by p.slug
    order by p.slug
  $$,
  $$
    values
      ('bdsp-national', 493), ('blueberry', 243), ('galar', 400), ('hisui', 242),
      ('kitakami', 200), ('letsgo-kanto', 153), ('original-sinnoh', 151), ('paldea', 400)
  $$,
  'regional dexes have the official number of entries'
);

select is(
  (
    select count(*)::int
    from public.pokedex_entries e
    where not exists (
      select 1 from public.pokedex_entry_forms ef where ef.pokedex_id = e.pokedex_id and ef.species_id = e.species_id
    )
  ),
  0,
  'every entry lists at least one form'
);

select is(
  (
    select count(*)::int
    from public.pokedex_entry_forms ef
    join public.forms f on f.id = ef.form_id
    where not f.is_storable
  ),
  0,
  'entries only list storable forms'
);

select set_eq(
  $$
    select p.slug
    from public.pokedexes p
    join public.version_groups vg on vg.id = p.version_group_id
    where vg.slug = 'scarlet-violet'
  $$,
  array['paldea', 'kitakami', 'blueberry'],
  'Scarlet and Violet group Paldea with both DLC dexes'
);

select set_eq(
  $$ select slug from public.pokedexes where dlc_version_group_id is not null $$,
  array['isle-of-armor', 'crown-tundra', 'kitakami', 'blueberry', 'hyperspace'],
  'DLC dexes point to their DLC'
);

select is(
  (
    select count(*)::int
    from public.pokedexes p
    join public.version_groups vg on vg.id = p.version_group_id
    where vg.parent_id is not null or not vg.home_compatible
  ),
  0,
  'dexes belong to base HOME-compatible version groups'
);

select set_eq(
  $$
    select f.slug from public.pokedex_entry_forms ef
    join public.forms f on f.id = ef.form_id
    join public.pokedexes p on p.id = ef.pokedex_id
    where p.slug = 'hisui' and ef.species_id = 58
  $$,
  array['growlithe-hisui'],
  'Legends: Arceus only has Hisuian Growlithe'
);

select set_eq(
  $$
    select f.slug from public.pokedex_entry_forms ef
    join public.forms f on f.id = ef.form_id
    join public.pokedexes p on p.id = ef.pokedex_id
    where p.slug = 'letsgo-kanto' and ef.species_id = 25
  $$,
  array['pikachu', 'pikachu-female'],
  'Let''s Go has no cap Pikachu'
);

select is(
  (
    select count(*)::int from public.pokedex_entry_forms ef
    join public.pokedexes p on p.id = ef.pokedex_id
    where p.slug = 'original-sinnoh' and ef.species_id = 201
  ),
  28,
  'BDSP lists all 28 Unown forms'
);

select throws_ok(
  $$ insert into public.pokedex_entry_forms (pokedex_id, species_id, form_id, sort_order) values (31, 194, 25, 9) $$,
  'P0001',
  null,
  'an entry cannot list a form of another species'
);

set local role anon;

select ok((select count(*) from public.pokedex_entry_forms) > 0, 'anonymous users can read pokedexes');

select * from finish();

rollback;
