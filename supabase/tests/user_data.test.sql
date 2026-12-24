begin;

select plan(25);

insert into auth.users (id, email)
values
  ('00000000-0000-0000-0000-00000000000a', 'ash@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'gary@example.com');

select results_eq(
  $$ select kind::text, box_count::int, slots_per_box::int from public.storages where user_id = '00000000-0000-0000-0000-00000000000a' order by kind $$,
  $$ values ('bank', 100, 30), ('home', 200, 30) $$,
  'signing up creates the HOME and Bank storages'
);

select is(
  (select count(*)::int from public.boxes where user_id = '00000000-0000-0000-0000-00000000000a'),
  300,
  'signing up creates every box'
);

select is(
  (select count(*)::int from public.living_dex_settings where user_id = '00000000-0000-0000-0000-00000000000a'),
  1,
  'signing up creates the living dex settings'
);

create temporary table fixture as
select
  (select id from public.games where slug = 'scarlet') as scarlet_id,
  (select id from public.pokedexes where slug = 'paldea') as paldea_id,
  (select id from public.pokedexes where slug = 'galar') as galar_id,
  (select id from public.forms where slug = 'wooper-paldea') as paldean_wooper_id,
  (select id from public.forms where species_id = 25 and is_default) as pikachu_id,
  (select id from public.forms where species_id = 25 and kind = 'gender') as female_pikachu_id,
  (select id from public.forms where species_id = 81 and is_default) as magnemite_id,
  (select id from public.forms where kind = 'mega' order by id limit 1) as mega_id,
  (select b.id from public.boxes b join public.storages s on s.id = b.storage_id where b.user_id = '00000000-0000-0000-0000-00000000000a' and s.kind = 'home' and b.position = 0) as ash_box_id;

grant select on fixture to authenticated;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select lives_ok(
  $$ insert into public.saves (id, game_id, name) select '00000000-0000-0000-0000-0000000005a1', scarlet_id, 'Main' from fixture $$,
  'a user creates a save'
);

select lives_ok(
  $$ insert into public.save_form_progress (save_id, pokedex_id, species_id, form_id, status, shiny_caught)
     select '00000000-0000-0000-0000-0000000005a1', paldea_id, 194, paldean_wooper_id, 'caught', true from fixture $$,
  'a user records progress in a dex of the save''s game'
);

select throws_ok(
  $$ insert into public.save_form_progress (save_id, pokedex_id, species_id, form_id, status)
     select '00000000-0000-0000-0000-0000000005a1', galar_id, 194, (select form_id from public.pokedex_entry_forms where pokedex_id = galar_id and species_id = 194 limit 1), 'seen'
     from fixture $$,
  '23514',
  null,
  'progress cannot be recorded in a dex of another game'
);

select throws_ok(
  $$ update public.save_form_progress set status = 'seen' where save_id = '00000000-0000-0000-0000-0000000005a1' $$,
  '23514',
  null,
  'a shiny catch requires a caught status'
);

select lives_ok(
  $$ insert into public.owned_pokemon (id, form_id, box_id, slot_index) select '00000000-0000-0000-0000-0000000000f1', pikachu_id, ash_box_id, 0 from fixture $$,
  'a user stores a Pokémon in a box'
);

select throws_ok(
  $$ insert into public.owned_pokemon (form_id, box_id, slot_index) select magnemite_id, ash_box_id, 0 from fixture $$,
  '23505',
  null,
  'two Pokémon cannot share a slot'
);

select throws_ok(
  $$ insert into public.owned_pokemon (form_id, box_id, slot_index) select magnemite_id, ash_box_id, 30 from fixture $$,
  '23514',
  null,
  'slots outside the box are rejected'
);

select throws_ok(
  $$ insert into public.owned_pokemon (form_id, box_id) select magnemite_id, ash_box_id from fixture $$,
  '23514',
  null,
  'a box needs a slot'
);

select is(
  (select gender::text from public.owned_pokemon where id = '00000000-0000-0000-0000-0000000000f1'),
  'male',
  'the gender of a gendered form is filled in'
);

select throws_ok(
  $$ insert into public.owned_pokemon (form_id, gender) select female_pikachu_id, 'male' from fixture $$,
  '23514',
  null,
  'the gender must match a gendered form'
);

select throws_ok(
  $$ insert into public.owned_pokemon (form_id, gender) select magnemite_id, 'male' from fixture $$,
  '23514',
  null,
  'genderless species have no gender'
);

select throws_ok(
  $$ insert into public.owned_pokemon (form_id) select mega_id from fixture $$,
  '23514',
  null,
  'battle-only forms cannot be stored'
);

select throws_ok(
  $$ insert into public.storages (user_id, kind, box_count, slots_per_box) values ('00000000-0000-0000-0000-00000000000a', 'home', 1, 1) $$,
  '42501',
  null,
  'users cannot create storages'
);

select lives_ok(
  $$ update public.boxes set name = 'Kanto' where id = (select ash_box_id from fixture) $$,
  'users rename their boxes'
);

select throws_ok(
  $$ update public.boxes set position = 250 where id = (select ash_box_id from fixture) $$,
  '42501',
  null,
  'users cannot move boxes'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);

select is(
  (select count(*)::int from public.saves) + (select count(*)::int from public.save_form_progress) + (select count(*)::int from public.owned_pokemon),
  0,
  'a user does not see another user''s saves, progress or Pokémon'
);

select is(
  (select count(*)::int from public.boxes),
  300,
  'a user sees only their own boxes'
);

select throws_ok(
  $$ insert into public.owned_pokemon (form_id, box_id, slot_index) select magnemite_id, ash_box_id, 1 from fixture $$,
  '23503',
  null,
  'a user cannot store a Pokémon in another user''s box'
);

select throws_ok(
  $$ insert into public.save_form_progress (save_id, pokedex_id, species_id, form_id, status)
     select '00000000-0000-0000-0000-0000000005a1', paldea_id, 194, paldean_wooper_id, 'seen' from fixture $$,
  '23514',
  null,
  'a user cannot record progress in another user''s save'
);

update public.saves set name = 'Stolen';

reset role;
set local role anon;

select throws_ok(
  $$ select * from public.owned_pokemon $$,
  '42501',
  null,
  'anonymous users cannot read user data'
);

reset role;

select is(
  (select name from public.saves where id = '00000000-0000-0000-0000-0000000005a1'),
  'Main',
  'a user cannot change another user''s save'
);

delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';

select is(
  (select count(*)::int from public.storages where user_id = '00000000-0000-0000-0000-00000000000a')
    + (select count(*)::int from public.owned_pokemon where user_id = '00000000-0000-0000-0000-00000000000a')
    + (select count(*)::int from public.saves where user_id = '00000000-0000-0000-0000-00000000000a'),
  0,
  'deleting an account removes its data'
);

select * from finish();

rollback;
