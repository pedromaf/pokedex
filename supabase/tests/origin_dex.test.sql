begin;

select plan(4);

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

select throws_ok(
  $$ insert into public.owned_pokemon (user_id, form_id, origin_game_id, origin_pokedex_id)
     values ('00000000-0000-0000-0000-00000000000a', 25,
       (select id from public.games where slug = 'sword'), (select id from public.pokedexes where slug = 'kitakami')) $$,
  'P0001',
  null,
  'a dex from another game is refused'
);

select throws_ok(
  $$ insert into public.owned_pokemon (user_id, form_id, origin_pokedex_id)
     values ('00000000-0000-0000-0000-00000000000a', 25, (select id from public.pokedexes where slug = 'kitakami')) $$,
  'P0001',
  null,
  'an origin dex needs an origin game'
);

select * from finish();
rollback;
