begin;

select plan(19);

insert into auth.users (id, email)
values
  ('00000000-0000-0000-0000-00000000000a', 'ash@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'gary@example.com');

create temporary table fixture as
select
  (select b.id from public.boxes b join public.storages s on s.id = b.storage_id
   where s.user_id = '00000000-0000-0000-0000-00000000000a' and s.kind = 'home' and b.position = 0) as home_0,
  (select b.id from public.boxes b join public.storages s on s.id = b.storage_id
   where s.user_id = '00000000-0000-0000-0000-00000000000a' and s.kind = 'home' and b.position = 1) as home_1,
  (select b.id from public.boxes b join public.storages s on s.id = b.storage_id
   where s.user_id = '00000000-0000-0000-0000-00000000000a' and s.kind = 'bank' and b.position = 0) as bank_0,
  (select id from public.forms where slug = 'bulbasaur') as bulbasaur_id,
  (select id from public.forms where slug = 'charmander') as charmander_id,
  (select id from public.forms where species_id = 25 and is_default) as pikachu_id,
  (select id from public.forms where slug = 'sprigatito') as sprigatito_id,
  (select id from public.forms where slug = 'meltan') as meltan_id,
  (select id from public.forms where slug = 'vulpix-alola') as alolan_vulpix_id,
  (select id from public.games where slug = 'scarlet') as scarlet_id,
  (select id from public.games where slug = 'x') as x_id;

create temporary table home_version as
select layout_version from public.storages
where user_id = '00000000-0000-0000-0000-00000000000a' and kind = 'home';

grant select on fixture, home_version to authenticated;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select lives_ok(
  $$ insert into public.owned_pokemon (id, form_id, origin_game_id, box_id, slot_index)
     select '00000000-0000-0000-0000-0000000000b1', bulbasaur_id, x_id, bank_0, 0 from fixture $$,
  'a Gen 1 Pokémon from a 3DS game is stored in Pokémon Bank'
);

select lives_ok(
  $$ insert into public.owned_pokemon (form_id, box_id, slot_index) select alolan_vulpix_id, bank_0, 2 from fixture $$,
  'Gen 7 regional forms are stored in Pokémon Bank'
);

select throws_ok(
  $$ insert into public.owned_pokemon (form_id, box_id, slot_index) select sprigatito_id, bank_0, 3 from fixture $$,
  'P0001',
  null,
  'Gen 9 forms cannot be stored in Pokémon Bank'
);

select throws_ok(
  $$ insert into public.owned_pokemon (form_id, box_id, slot_index) select meltan_id, bank_0, 3 from fixture $$,
  'P0001',
  null,
  'forms introduced in Let''s Go cannot be stored in Pokémon Bank'
);

select throws_ok(
  $$ insert into public.owned_pokemon (form_id, origin_game_id, box_id, slot_index) select bulbasaur_id, scarlet_id, bank_0, 3 from fixture $$,
  'P0001',
  null,
  'Pokémon from Switch games cannot be stored in Pokémon Bank'
);

select lives_ok(
  $$ insert into public.owned_pokemon (id, form_id, box_id, slot_index) select '00000000-0000-0000-0000-0000000000a1', pikachu_id, home_0, 0 from fixture $$,
  'a Pokémon is stored in HOME'
);

select is(
  (select reached_home from public.owned_pokemon where id = '00000000-0000-0000-0000-0000000000a1'),
  true,
  'Pokémon stored in HOME are marked as having reached HOME'
);

select cmp_ok(
  (select layout_version from public.storages where kind = 'home'),
  '>',
  (select layout_version from home_version),
  'storing a Pokémon bumps the storage layout version'
);

select lives_ok(
  $$ select public.move_pokemon('00000000-0000-0000-0000-0000000000a1', (select home_0 from fixture), 5::smallint) $$,
  'a Pokémon moves to an empty slot'
);

select throws_ok(
  $$ select public.move_pokemon('00000000-0000-0000-0000-0000000000b1', (select home_0 from fixture), 5::smallint) $$,
  'P0001',
  null,
  'a swap that would send a HOME Pokémon to Pokémon Bank is rejected'
);

select results_eq(
  $$ select box_id = (select bank_0 from fixture), slot_index::int from public.owned_pokemon where id = '00000000-0000-0000-0000-0000000000b1' $$,
  $$ values (true, 0) $$,
  'a rejected move changes nothing'
);

select lives_ok(
  $$ select public.move_pokemon('00000000-0000-0000-0000-0000000000b1', (select home_1 from fixture), 0::smallint) $$,
  'a Pokémon moves from Pokémon Bank to HOME'
);

select throws_ok(
  $$ select public.move_pokemon('00000000-0000-0000-0000-0000000000b1', (select bank_0 from fixture), 1::smallint) $$,
  'P0001',
  null,
  'a Pokémon that reached HOME cannot return to Pokémon Bank'
);

insert into public.owned_pokemon (id, form_id, box_id, slot_index)
select '00000000-0000-0000-0000-0000000000c1', charmander_id, home_0, 1 from fixture;

select public.move_pokemon('00000000-0000-0000-0000-0000000000a1', (select home_0 from fixture), 1::smallint);

select results_eq(
  $$ select id::text, slot_index::int from public.owned_pokemon where box_id = (select home_0 from fixture) order by slot_index $$,
  $$ values ('00000000-0000-0000-0000-0000000000a1', 1), ('00000000-0000-0000-0000-0000000000c1', 5) $$,
  'moving onto an occupied slot swaps the two Pokémon'
);

insert into public.owned_pokemon (id, form_id) select '00000000-0000-0000-0000-0000000000d1', charmander_id from fixture;

select throws_ok(
  $$ select public.move_pokemon('00000000-0000-0000-0000-0000000000d1', (select home_0 from fixture), 1::smallint) $$,
  'P0001',
  null,
  'an unboxed Pokémon cannot take an occupied slot'
);

select results_eq(
  $$ select box_id = (select home_0 from fixture), slot_index::int from public.first_free_slot('home') $$,
  $$ values (true, 0) $$,
  'the first free HOME slot is found'
);

select throws_ok(
  $$ update public.owned_pokemon set reached_home = false where id = '00000000-0000-0000-0000-0000000000b1' $$,
  '42501',
  null,
  'users cannot clear the reached HOME mark'
);

create temporary table version_before_notes as select layout_version from public.storages where kind = 'home';
update public.owned_pokemon set notes = 'Partner' where id = '00000000-0000-0000-0000-0000000000a1';

select is(
  (select layout_version from public.storages where kind = 'home'),
  (select layout_version from version_before_notes),
  'editing details does not bump the layout version'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);

select throws_ok(
  $$ select public.move_pokemon('00000000-0000-0000-0000-0000000000a1', null, null) $$,
  'P0002',
  null,
  'a user cannot move another user''s Pokémon'
);

select * from finish();

rollback;
