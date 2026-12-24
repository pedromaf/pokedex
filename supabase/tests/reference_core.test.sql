begin;

select plan(16);

select is((select count(*)::int from public.species), 1025, 'all species up to generation 9 are loaded');

select is(
  (select count(*)::int from public.forms where is_default),
  (select count(*)::int from public.species),
  'every species has exactly one default form'
);

select is(
  (
    select count(*)::int
    from public.species s
    where s.has_gender_differences
      and not exists (select 1 from public.forms f where f.species_id = s.id and f.gender = 'female')
  ),
  0,
  'every species with gender differences has a female form'
);

select is(
  (
    select count(*)::int
    from public.forms f
    where f.is_default
      and exists (select 1 from public.forms g where g.species_id = f.species_id and g.gender = 'female')
      and f.gender is distinct from 'male'
  ),
  0,
  'default forms of species with a female form are male'
);

select is(
  (select count(*)::int from public.forms where is_storable and kind in ('mega', 'gigantamax', 'battle_only', 'unobtainable')),
  0,
  'mega, gigantamax, battle-only and unobtainable forms cannot be stored'
);

select is(
  (select count(*)::int from public.forms
   where (kind = 'regional' or (kind = 'gender' and form_slug like '%-female' and form_slug <> 'female')) <> (region_id is not null)),
  0,
  'only regional forms and their female variants have a region'
);

select set_eq(
  $$ select slug from public.forms where species_id = 194 and is_storable $$,
  array['wooper', 'wooper-female', 'wooper-paldea'],
  'Wooper has its default, female and Paldean forms'
);

select set_eq(
  $$ select slug from public.version_groups where parent_id = (select id from public.version_groups where slug = 'scarlet-violet') $$,
  array['the-teal-mask', 'the-indigo-disk'],
  'Scarlet and Violet DLCs point to their base version group'
);

select is(
  (select count(*)::int from public.version_groups where parent_id is not null and not home_compatible),
  0,
  'DLC version groups inherit HOME compatibility'
);

select is(
  (select count(*)::int from public.games g join public.version_groups vg on vg.id = g.version_group_id where vg.parent_id is not null),
  0,
  'games are only base versions, never DLCs'
);

set local role anon;

select ok((select count(*) from public.forms) > 0, 'anonymous users can read reference data');

select throws_ok(
  $$ insert into public.regions (id, slug, name) values (99, 'test', 'Test') $$,
  '42501',
  null,
  'anonymous users cannot write reference data'
);

select is(
  (select count(*)::int from public.balls),
  38,
  'standard, special, apricorn and Hisuian balls are seeded'
);

select results_eq(
  $$ select slug from public.balls order by sort_order limit 4 $$,
  $$ values ('poke-ball'), ('great-ball'), ('ultra-ball'), ('master-ball') $$,
  'the common balls lead the list'
);

select is(
  (select count(*)::int from public.forms where slug like 'pikachu-%-cap' and (gender is distinct from 'male' or shiny_available)),
  0,
  'cap Pikachu is always male and never shiny'
);

select is(
  (select array_agg(f.slug order by f.slug)
   from public.pokedex_entry_forms e
   join public.pokedexes p on p.id = e.pokedex_id
   join public.forms f on f.id = e.form_id
   where p.slug = 'hisui' and f.slug like 'sneasel-hisui%'),
  array['sneasel-hisui', 'sneasel-hisui-female'],
  'Hisuian Sneasel has a female form wherever the regional form appears'
);

select * from finish();

rollback;
