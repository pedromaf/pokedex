begin;

select plan(5);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'ash@example.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select lives_ok(
  $$ insert into public.owned_pokemon (user_id, form_id, origin_game_id, origin_pokedex_id)
     values ('00000000-0000-0000-0000-00000000000a', 25,
       (select id from public.games where slug = 'scarlet'), (select id from public.pokedexes where slug = 'kitakami')) $$,
  'a DLC dex of the origin game that lists the species is accepted'
);

select throws_ok(
  $$ insert into public.owned_pokemon (user_id, form_id, origin_game_id, origin_pokedex_id)
     values ('00000000-0000-0000-0000-00000000000a', 1,
       (select id from public.games where slug = 'scarlet'), (select id from public.pokedexes where slug = 'kitakami')) $$,
  'P0001',
  null,
  'a dex that does not list the species is refused'
);

select lives_ok(
  $$ insert into public.owned_pokemon (user_id, form_id, origin_game_id, origin_pokedex_id)
     values ('00000000-0000-0000-0000-00000000000a', 25,
       (select id from public.games where slug = 'sword'), (select id from public.pokedexes where slug = 'kitakami')) $$,
  'a dex of a game the Pokémon passed through is accepted'
);

insert into public.saves (id, user_id, game_id, trainer_name, trainer_id)
values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000000a',
  (select id from public.games where slug = 'scarlet'), 'Ash', '1');

insert into public.owned_pokemon (id, user_id, form_id, box_id, slot_index)
select '00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-00000000000a', 25, b.id, 0
from public.boxes b join public.storages s on s.id = b.storage_id
where s.kind = 'home' and b.position = 0;

insert into public.owned_pokemon (id, user_id, form_id, box_id, slot_index)
select '00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-00000000000a', 25, b.id, 0
from public.boxes b join public.storages s on s.id = b.storage_id
where s.save_id = '00000000-0000-0000-0000-0000000000f1' and b.position = 0;

select is(
  (select origin_dex_national from public.owned_pokemon where id = '00000000-0000-0000-0000-0000000000f2'),
  true,
  'a Pokémon in HOME without an origin dex counts as National'
);

select is(
  (select origin_dex_national or origin_pokedex_id is not null from public.owned_pokemon where id = '00000000-0000-0000-0000-0000000000f3'),
  false,
  'a Pokémon in a save may have no origin dex'
);

select * from finish();
rollback;
