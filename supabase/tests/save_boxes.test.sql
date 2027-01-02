begin;

select plan(35);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000d', 'may@example.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);

insert into public.saves (id, game_id, trainer_name, trainer_id)
values
  ('00000000-0000-0000-0000-0000000000a1', (select id from public.games where slug = 'scarlet'), 'Scarlet', '1'),
  ('00000000-0000-0000-0000-0000000000a2', (select id from public.games where slug = 'violet'), 'Violet', '1'),
  ('00000000-0000-0000-0000-0000000000a3', (select id from public.games where slug = 'firered-switch'), 'FireRed', '1'),
  ('00000000-0000-0000-0000-0000000000a4', (select id from public.games where slug = 'x'), 'X', '1'),
  ('00000000-0000-0000-0000-0000000000a5', (select id from public.games where slug = 'emerald'), 'Emerald', '1'),
  ('00000000-0000-0000-0000-0000000000a6', (select id from public.games where slug = 'red'), 'Red', '1'),
  ('00000000-0000-0000-0000-0000000000a7', (select id from public.games where slug = 'pokemon-go'), 'GO', '1'),
  ('00000000-0000-0000-0000-0000000000a8', (select id from public.games where slug = 'ruby'), 'Ruby', '1');

create temporary table box_of as
select s.kind::text || coalesce(':' || g.slug, '') as place, b.id
from public.storages s
join public.boxes b on b.storage_id = s.id and b.position = 0
left join public.saves sv on sv.id = s.save_id
left join public.games g on g.id = sv.game_id;

create function pg_temp.box(place text) returns uuid language sql as $$ select id from box_of where box_of.place = $1 $$;

create function pg_temp.put(pokemon uuid, place text, slot smallint) returns void language sql as $$
  update public.owned_pokemon set box_id = pg_temp.box(place), slot_index = slot where id = pokemon
$$;

select results_eq(
  $$ select g.slug, s.box_count::int, s.slots_per_box::int, (select count(*)::int from public.boxes b where b.storage_id = s.id)
     from public.storages s join public.saves sv on sv.id = s.save_id join public.games g on g.id = sv.game_id
     where g.slug in ('scarlet', 'red') order by g.slug $$,
  $$ values ('red', 12, 20, 12), ('scarlet', 32, 30, 32) $$,
  'a new save gets the boxes of its game'
);

insert into public.owned_pokemon (id, form_id, box_id, slot_index)
values
  ('00000000-0000-0000-0000-0000000000b1', 25, pg_temp.box('home'), 0),
  ('00000000-0000-0000-0000-0000000000b2', 16, pg_temp.box('home'), 1),
  ('00000000-0000-0000-0000-0000000000b3', 25, pg_temp.box('bank'), 0);

update public.owned_pokemon set origin_game_id = (select id from public.games where slug = 'scarlet')
where id = '00000000-0000-0000-0000-0000000000b1';

select is(
  (select count(*)::int from public.save_form_progress where save_id = '00000000-0000-0000-0000-0000000000a1'),
  0,
  'a copy in HOME does not mark the save dex, even when it came from that game'
);

select lives_ok($$ select pg_temp.put('00000000-0000-0000-0000-0000000000b1', 'save:scarlet', 0::smallint) $$,
  'HOME sends a Pokémon to a Switch save');

select is(
  (select status::text from public.save_form_progress where save_id = '00000000-0000-0000-0000-0000000000a1' and form_id = 25),
  'caught',
  'the form is marked caught in the save dex'
);

insert into public.owned_pokemon (id, form_id, is_shiny, box_id, slot_index, origin_pokedex_id)
values ('00000000-0000-0000-0000-0000000000b5', 906, true, pg_temp.box('save:scarlet'), 20,
  (select id from public.pokedexes where slug = 'paldea'));

select is(
  (select shiny_status::text from public.save_form_progress where save_id = '00000000-0000-0000-0000-0000000000a1' and form_id = 906),
  'caught',
  'a shiny copy marks the shiny dex'
);

select is(
  (select status from public.save_form_progress where save_id = '00000000-0000-0000-0000-0000000000a1' and form_id = 906),
  null,
  'a shiny copy leaves the normal dex alone'
);

insert into public.owned_pokemon (form_id, box_id, slot_index, origin_pokedex_id)
values (194, pg_temp.box('save:scarlet'), 21, (select id from public.pokedexes where slug = 'kitakami'));

select is(
  (select status::text from public.save_form_progress p join public.pokedexes d on d.id = p.pokedex_id
   where p.save_id = '00000000-0000-0000-0000-0000000000a1' and p.form_id = 194 and d.slug = 'kitakami'),
  'caught',
  'a Pokémon marks the dex it came from'
);

select is(
  (select count(*)::int from public.save_form_progress p join public.pokedexes d on d.id = p.pokedex_id
   where p.save_id = '00000000-0000-0000-0000-0000000000a1' and p.form_id = 194 and d.slug <> 'kitakami'),
  0,
  'other dexes of the game that list the species stay unmarked'
);

select throws_ok($$ select pg_temp.put('00000000-0000-0000-0000-0000000000b2', 'save:scarlet', 1::smallint) $$,
  'P0001', 'Form pidgey does not exist in this game', 'a form missing from the game is refused');

insert into public.owned_pokemon (id, form_id, box_id, slot_index)
values ('00000000-0000-0000-0000-0000000000b4', 151, pg_temp.box('home'), 2);

select lives_ok($$ select pg_temp.put('00000000-0000-0000-0000-0000000000b4', 'save:scarlet', 2::smallint) $$,
  'a Pokémon that exists in the game but not in its dexes is accepted');

select is(
  (select count(*)::int from public.save_form_progress where save_id = '00000000-0000-0000-0000-0000000000a1' and form_id = 151),
  0,
  'a Pokémon outside the game dexes does not mark the save dex'
);

select throws_ok(
  $$ insert into public.owned_pokemon (form_id, box_id, slot_index) values (906, pg_temp.box('save:ruby'), 5) $$,
  'P0001', 'Form sprigatito does not exist in this game', 'an older game refuses Pokémon from later generations');

select throws_ok($$ select pg_temp.put('00000000-0000-0000-0000-0000000000b1', 'save:violet', 0::smallint) $$,
  'P0001', 'Pokémon cannot move between two saves', 'saves do not trade directly');

select lives_ok($$ select pg_temp.put('00000000-0000-0000-0000-0000000000b1', 'save:scarlet', 5::smallint) $$,
  'moving inside the same save is free');

select lives_ok($$ select pg_temp.put('00000000-0000-0000-0000-0000000000b1', 'home', 0::smallint) $$,
  'a Switch save sends back to HOME');

select is(
  (select status::text from public.save_form_progress where save_id = '00000000-0000-0000-0000-0000000000a1' and form_id = 25),
  'caught',
  'the save dex keeps the mark after the Pokémon leaves the save'
);

select throws_ok($$ select pg_temp.put('00000000-0000-0000-0000-0000000000b1', 'save:firered-switch', 0::smallint) $$,
  'P0001', 'This game cannot receive Pokémon', 'FireRed on Switch does not receive from HOME');

select throws_ok($$ select pg_temp.put('00000000-0000-0000-0000-0000000000b3', 'save:scarlet', 0::smallint) $$,
  'P0001', 'This game does not connect to that storage', 'Bank does not connect to Switch games');

select lives_ok($$ select pg_temp.put('00000000-0000-0000-0000-0000000000b3', 'save:x', 0::smallint) $$,
  'Bank sends to a 3DS game');

select lives_ok($$ select pg_temp.put('00000000-0000-0000-0000-0000000000b3', 'bank', 0::smallint) $$,
  'a 3DS game sends back to Bank');

select throws_ok($$ select pg_temp.put('00000000-0000-0000-0000-0000000000b3', 'save:emerald', 0::smallint) $$,
  'P0001', 'This game cannot receive Pokémon', 'Bank does not send to GBA games');

insert into public.owned_pokemon (id, form_id, origin_game_id, box_id, slot_index)
values
  ('00000000-0000-0000-0000-0000000000c1', 25, (select id from public.games where slug = 'firered-switch'),
   pg_temp.box('save:firered-switch'), 0),
  ('00000000-0000-0000-0000-0000000000c2', 25, (select id from public.games where slug = 'emerald'),
   pg_temp.box('save:emerald'), 0);

select throws_ok($$ select pg_temp.put('00000000-0000-0000-0000-0000000000c1', 'bank', 1::smallint) $$,
  'P0001', 'This game does not connect to that storage', 'a Switch game does not reach Bank');

select lives_ok($$ select pg_temp.put('00000000-0000-0000-0000-0000000000c1', 'home', 2::smallint) $$,
  'FireRed on Switch sends to HOME');

select is((select reached_home from public.owned_pokemon where id = '00000000-0000-0000-0000-0000000000c1'), true,
  'the Pokémon is marked as having reached HOME');

select throws_ok($$ select pg_temp.put('00000000-0000-0000-0000-0000000000c2', 'home', 3::smallint) $$,
  'P0001', 'This game does not connect to that storage', 'a GBA game does not reach HOME directly');

select lives_ok($$ select pg_temp.put('00000000-0000-0000-0000-0000000000c2', 'bank', 1::smallint) $$,
  'a GBA game sends to Bank');

select throws_ok(
  $$ insert into public.owned_pokemon (form_id, origin_game_id, box_id, slot_index)
     values (25, (select id from public.games where slug = 'firered-switch'), pg_temp.box('bank'), 2) $$,
  'P0001', 'Pokémon from this game cannot be stored in Pokémon Bank', 'a Switch origin never enters Bank');

select is(
  (select count(*)::int from public.first_free_slot('home') f join box_of on box_of.id = f.box_id where box_of.place = 'home'),
  1,
  'the first free slot ignores save boxes'
);

insert into public.owned_pokemon (id, form_id, box_id, slot_index)
values
  ('00000000-0000-0000-0000-0000000000c3', 16, pg_temp.box('save:pokemon-go'), 0),
  ('00000000-0000-0000-0000-0000000000c4', 197, pg_temp.box('save:ruby'), 0);

select lives_ok($$ select pg_temp.put('00000000-0000-0000-0000-0000000000c3', 'home', 4::smallint) $$,
  'GO sends to HOME');

select throws_ok($$ select pg_temp.put('00000000-0000-0000-0000-0000000000c4', 'home', 5::smallint) $$,
  'P0001', 'This game does not connect to that storage', 'Ruby does not reach HOME directly');

select is(
  (select count(*)::int from public.owned_pokemon where id = '00000000-0000-0000-0000-0000000000c4'),
  1,
  'an older game accepts Pokémon from earlier generations outside its regional dex'
);

delete from public.owned_pokemon where id = '00000000-0000-0000-0000-0000000000b1';

select is(
  (select status::text from public.save_form_progress where save_id = '00000000-0000-0000-0000-0000000000a1' and form_id = 25),
  'caught',
  'the save dex keeps the mark after the Pokémon is deleted'
);

insert into public.owned_pokemon (form_id, box_id, slot_index) values (25, pg_temp.box('save:violet'), 0);

delete from public.saves where id = '00000000-0000-0000-0000-0000000000a2';

select is(
  (select count(*)::int from public.owned_pokemon o where o.box_id = pg_temp.box('save:violet')),
  0,
  'deleting a save deletes the Pokémon in its boxes'
);

select is(
  (select count(*)::int from public.storages where save_id = '00000000-0000-0000-0000-0000000000a2'),
  0,
  'deleting a save deletes its storage'
);

reset role;

select lives_ok($$ delete from auth.users where id = '00000000-0000-0000-0000-00000000000d' $$,
  'deleting an account with Pokémon in save boxes works');

select * from finish();
rollback;
