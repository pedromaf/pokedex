begin;

select plan(3);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000003a', 'oak@example.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000003a","role":"authenticated"}', true);

insert into public.saves (id, game_id, trainer_name, trainer_id)
values ('00000000-0000-0000-0000-0000000003a1', (select id from public.games where slug = 'scarlet'), 'Oak', '1');

create temporary table save_box as
select b.id from public.boxes b join public.storages s on s.id = b.storage_id
where s.save_id = '00000000-0000-0000-0000-0000000003a1' and b.position = 0;

create function pg_temp.paldea(form integer) returns text language sql as $$
  select status::text from public.save_form_progress
  where save_id = '00000000-0000-0000-0000-0000000003a1'
    and pokedex_id = (select id from public.pokedexes where slug = 'paldea') and form_id = $1
$$;

update public.living_dex_settings set save_dex_other_games = false;

insert into public.owned_pokemon (form_id, box_id, slot_index, origin_game_id, origin_pokedex_id)
values
  (25, (select id from save_box), 0, (select id from public.games where slug = 'sword'),
   (select id from public.pokedexes where slug = 'paldea')),
  (906, (select id from save_box), 1, (select id from public.games where slug = 'violet'),
   (select id from public.pokedexes where slug = 'paldea'));

select is(pg_temp.paldea(25), null, 'a Pokémon from another game is left out when asked');
select is(pg_temp.paldea(906), 'caught', 'a Pokémon from the paired version still counts');

update public.living_dex_settings set save_dex_other_games = true;

insert into public.owned_pokemon (form_id, box_id, slot_index, origin_game_id, origin_pokedex_id)
values (25, (select id from save_box), 2, (select id from public.games where slug = 'sword'),
  (select id from public.pokedexes where slug = 'paldea'));

select is(pg_temp.paldea(25), 'caught', 'Pokémon from other games count by default');

select * from finish();

rollback;
