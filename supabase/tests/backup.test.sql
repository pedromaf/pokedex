begin;

select plan(15);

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
  (select b.id from public.boxes b join public.storages s on s.id = b.storage_id
   where s.user_id = '00000000-0000-0000-0000-00000000000b' and s.kind = 'home' and b.position = 0) as other_home_0;

grant select on fixture to authenticated;

insert into public.owned_pokemon (user_id, form_id, is_shiny, ball_id, origin_game_id, origin_pokedex_id, nickname, box_id, slot_index)
select '00000000-0000-0000-0000-00000000000a', 25, true, (select id from public.balls where slug = 'great-ball'),
  (select id from public.games where slug = 'scarlet'), (select id from public.pokedexes where slug = 'kitakami'),
  'Sparky', home_1, 4
from fixture;

insert into public.owned_pokemon (user_id, form_id, origin_game_id, box_id, slot_index)
select '00000000-0000-0000-0000-00000000000a', 1, (select id from public.games where slug = 'x'), bank_0, 2
from fixture;

insert into public.owned_pokemon (user_id, form_id, box_id, slot_index)
values ('00000000-0000-0000-0000-00000000000a', 4, null, null);

insert into public.owned_pokemon (user_id, form_id, box_id, slot_index)
select '00000000-0000-0000-0000-00000000000b', 7, other_home_0, 0 from fixture;

insert into public.saves (id, user_id, game_id, trainer_name, trainer_id)
values ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-00000000000a',
  (select id from public.games where slug = 'scarlet'), 'Ash', '123456');

insert into public.save_form_progress (save_id, user_id, pokedex_id, form_id, status, shiny_status)
values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-00000000000a', (select id from public.pokedexes where slug = 'paldea'), 25, 'seen', 'caught'),
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-00000000000a', (select id from public.pokedexes where slug = 'kitakami'), 25, 'caught', null),
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-00000000000a', (select id from public.pokedexes where slug = 'paldea'), 26, null, 'seen');

insert into public.saves (id, user_id, game_id, trainer_name, trainer_id, created_at)
values ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-00000000000a',
  (select id from public.games where slug = 'legends-za'), 'Ash', '654321', now() + interval '1 minute');

insert into public.save_mega_progress (save_id, user_id, form_id, status, shiny_status)
values ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-00000000000a',
  (select id from public.forms where slug = 'charizard-mega-x'), 'caught', 'seen');

insert into public.owned_pokemon (user_id, form_id, box_id, slot_index)
select '00000000-0000-0000-0000-00000000000a', 906, b.id, 3
from public.storages s
join public.boxes b on b.storage_id = s.id and b.position = 1
where s.save_id = '00000000-0000-0000-0000-0000000000d1';

update public.boxes set name = 'Favoritos' where id = (select home_1 from fixture);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select public.set_box_order(
  (select storage_id from public.boxes where id = (select home_0 from fixture)),
  (select array_agg(id order by case when id = (select home_1 from fixture) then -1 else position end)
   from public.boxes where storage_id = (select storage_id from public.boxes where id = (select home_0 from fixture)))
);

update public.living_dex_settings set normal_kinds = '{default,regional}'
where user_id = '00000000-0000-0000-0000-00000000000a';

create temporary table snapshot as select public.export_backup() as backup;

select is(
  (select jsonb_array_length(backup -> 'pokemon') from snapshot),
  4,
  'the backup lists every Pokémon of the user, boxed or not'
);

select is(
  (select entry - 'createdAt' from snapshot, jsonb_array_elements(backup -> 'pokemon') as p (entry) where (entry ->> 'form')::int = 906)
    @> '{"storage": "save", "save": 1, "box": 2, "slot": 3}'::jsonb,
  true,
  'a Pokémon in a save box points to that save'
);

select is(
  (select count(*)::integer from snapshot, jsonb_array_elements(backup -> 'pokemon') as p (entry)
   where entry ->> 'originDex' = 'kitakami'),
  1,
  'the backup keeps the origin dex'
);

select is(
  (select entry -> 'progress' from snapshot, jsonb_array_elements(backup -> 'saves') as s (entry) where entry ->> 'trainerId' = '123456')
    @> '[{"dex": "kitakami", "form": 25, "status": "caught"}, {"dex": "paldea", "form": 25, "status": "seen"}]'::jsonb,
  true,
  'the backup keeps the save progress of each dex apart'
);

select is(
  (select entry -> 'megaProgress' from snapshot, jsonb_array_elements(backup -> 'saves') as s (entry) where entry ->> 'trainerId' = '654321'),
  '[{"form": 10134, "status": "caught", "shinyStatus": "seen"}]'::jsonb,
  'the backup keeps the Mega Evolution Pokédex'
);

select is(
  (select backup -> 'storages' -> 0 -> 'boxes' -> 0 from snapshot),
  '{"number": 2, "name": "Favoritos"}'::jsonb,
  'the backup keeps box order and names'
);

delete from public.saves;
delete from public.owned_pokemon;
update public.boxes set name = null;
update public.living_dex_settings set normal_kinds = '{default}';

select is(
  (select public.import_backup(backup) from snapshot),
  '{"saves": 2, "pokemon": 4}'::jsonb,
  'importing reports what came back'
);

select is(
  (select public.export_backup() - 'exportedAt' from snapshot),
  (select backup - 'exportedAt' from snapshot),
  'an import restores exactly what was exported'
);

select is(
  (select public.import_backup(backup) - 'x' from snapshot),
  '{"saves": 2, "pokemon": 4}'::jsonb,
  'importing again replaces the data instead of duplicating it'
);

select is(
  (select count(*)::integer from public.owned_pokemon),
  4,
  'the second import leaves no duplicates'
);

select throws_ok(
  $$ select public.import_backup('{"format":"something-else","version":1}') $$,
  '22023',
  'Not a Pokédex backup',
  'foreign files are refused'
);

select throws_ok(
  $$ select public.import_backup(jsonb_set(backup, '{pokemon,1,slot}', backup -> 'pokemon' -> 0 -> 'slot')
       || jsonb_build_object('pokemon', jsonb_build_array(backup -> 'pokemon' -> 0, backup -> 'pokemon' -> 0)))
     from snapshot $$,
  '22023',
  null,
  'a backup with two Pokémon in one slot is refused'
);

select is(
  (select public.import_backup(jsonb_set(backup, '{saves,0,progress}', '[{"form": 25, "status": "caught"}]'::jsonb)) ->> 'saves'
   from snapshot),
  '2',
  'an older backup without dex progress still imports'
);

select is(
  (select count(*)::integer from public.save_form_progress p join public.saves sv on sv.id = p.save_id
   where sv.trainer_id = '123456' and p.form_id = 25),
  (select count(distinct d.id)::integer from public.pokedexes d
   join public.pokedex_entry_forms ef on ef.pokedex_id = d.id
   where d.version_group_id = (select version_group_id from public.games where slug = 'scarlet') and ef.form_id = 25),
  'progress without a dex goes to every dex of the game that lists the form'
);

reset role;

select is(
  (select count(*)::integer from public.owned_pokemon where user_id = '00000000-0000-0000-0000-00000000000b'),
  1,
  'other users keep their data'
);

select * from finish();
rollback;
