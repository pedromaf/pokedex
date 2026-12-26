begin;

select plan(9);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000b', 'misty@example.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);

insert into public.saves (id, user_id, game_id, trainer_name, trainer_id)
values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000b',
  (select id from public.games where slug = 'scarlet'), 'Misty', '2');

create temporary table slots on commit drop as
select
  (select b.id from public.boxes b join public.storages s on s.id = b.storage_id
   where s.user_id = '00000000-0000-0000-0000-00000000000b' and s.kind = 'home' and b.position = 0) as home_box,
  (select b.id from public.boxes b join public.storages s on s.id = b.storage_id
   where s.save_id = '00000000-0000-0000-0000-0000000000e1' and b.position = 0) as save_box;

insert into public.owned_pokemon (id, user_id, form_id, box_id, slot_index, origin_game_id, origin_pokedex_id, ball_id)
select '00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-00000000000b', 25, home_box, 0,
  (select id from public.games where slug = 'sword'), (select id from public.pokedexes where slug = 'galar'),
  (select id from public.balls where slug = 'lafeather-ball')
from slots;

insert into public.owned_pokemon (id, user_id, form_id, box_id, slot_index, origin_game_id, origin_pokedex_id)
select '00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-00000000000b', 25, home_box, 1,
  (select id from public.games where slug = 'scarlet'), (select id from public.pokedexes where slug = 'kitakami')
from slots;

insert into public.owned_pokemon (id, user_id, form_id, box_id, slot_index)
select '00000000-0000-0000-0000-0000000000e4', '00000000-0000-0000-0000-00000000000b', 25, home_box, 2
from slots;

insert into public.owned_pokemon (id, user_id, form_id, box_id, slot_index, origin_game_id, origin_pokedex_id)
select '00000000-0000-0000-0000-0000000000e5', '00000000-0000-0000-0000-00000000000b', 144, home_box, 3,
  (select id from public.games where slug = 'sword'), (select id from public.pokedexes where slug = 'crown-tundra')
from slots;

update public.owned_pokemon o set box_id = s.save_box, slot_index = o.slot_index
from slots s
where o.id in ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000e3',
  '00000000-0000-0000-0000-0000000000e4', '00000000-0000-0000-0000-0000000000e5');

select is(
  (select d.slug from public.owned_pokemon o join public.pokedexes d on d.id = o.origin_pokedex_id
   where o.id = '00000000-0000-0000-0000-0000000000e2'),
  'paldea',
  'a dex of another game becomes the first dex of the save game that lists the species'
);

select is(
  (select d.slug from public.owned_pokemon o join public.pokedexes d on d.id = o.origin_pokedex_id
   where o.id = '00000000-0000-0000-0000-0000000000e3'),
  'kitakami',
  'a dex of the save game is kept'
);

select is(
  (select d.slug || ':' || o.origin_dex_national from public.owned_pokemon o
   join public.pokedexes d on d.id = o.origin_pokedex_id
   where o.id = '00000000-0000-0000-0000-0000000000e4'),
  'paldea:false',
  'a National Pokémon gets a dex of the save game'
);

select is(
  (select coalesce(origin_pokedex_id::text, 'none') || ':' || origin_dex_national from public.owned_pokemon
   where id = '00000000-0000-0000-0000-0000000000e5'),
  'none:false',
  'a Pokémon no dex of the save game lists has no dex'
);

select is(
  (select b.slug from public.owned_pokemon o join public.balls b on b.id = o.ball_id
   where o.id = '00000000-0000-0000-0000-0000000000e2'),
  'lafeather-ball',
  'the true ball does not change when the game lacks it'
);

update public.owned_pokemon o set box_id = s.home_box
from slots s
where o.id in ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000e5');

select is(
  (select d.slug || ':' || o.origin_dex_national from public.owned_pokemon o
   join public.pokedexes d on d.id = o.origin_pokedex_id
   where o.id = '00000000-0000-0000-0000-0000000000e2'),
  'paldea:false',
  'back in HOME the Pokémon keeps the dex of the game it came from'
);

select is(
  (select coalesce(origin_pokedex_id::text, 'none') || ':' || origin_dex_national from public.owned_pokemon
   where id = '00000000-0000-0000-0000-0000000000e5'),
  'none:true',
  'a Pokémon without a dex becomes National in HOME'
);

update public.owned_pokemon set origin_pokedex_id = (select id from public.pokedexes where slug = 'galar')
where id = '00000000-0000-0000-0000-0000000000e3';

select is(
  (select d.slug from public.owned_pokemon o join public.pokedexes d on d.id = o.origin_pokedex_id
   where o.id = '00000000-0000-0000-0000-0000000000e3'),
  'galar',
  'editing the dex inside a save is left alone'
);

insert into public.owned_pokemon (id, user_id, form_id, box_id, slot_index)
select '00000000-0000-0000-0000-0000000000e6', '00000000-0000-0000-0000-00000000000b', 25, save_box, 5
from slots;

select is(
  (select coalesce(origin_pokedex_id::text, 'none') from public.owned_pokemon
   where id = '00000000-0000-0000-0000-0000000000e6'),
  'none',
  'a Pokémon created in a save keeps the dex it was given'
);

select * from finish();
rollback;
