begin;

select plan(14);

insert into auth.users (id, email)
values
  ('00000000-0000-0000-0000-00000000001a', 'gary@example.com'),
  ('00000000-0000-0000-0000-00000000001b', 'erika@example.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000001a","role":"authenticated"}', true);

insert into public.saves (id, game_id, trainer_name, trainer_id)
values ('00000000-0000-0000-0000-0000000001a1', (select id from public.games where slug = 'scarlet'), 'Gary', '123456');

select throws_ok(
  $$ insert into public.saves (game_id, trainer_name, trainer_id)
     values ((select id from public.games where slug = 'violet'), 'Ash', '123456') $$,
  '23514',
  'The trainer ID 123456 already belongs to Gary',
  'a save cannot give a known ID to another name'
);

select throws_ok(
  $$ insert into public.saves (game_id, trainer_name, trainer_id)
     values ((select id from public.games where slug = 'violet'), 'gary', '123456') $$,
  '23514',
  'The trainer ID 123456 already belongs to Gary',
  'names are case sensitive'
);

select lives_ok(
  $$ insert into public.saves (id, game_id, trainer_name, trainer_id)
     values ('00000000-0000-0000-0000-0000000001a2', (select id from public.games where slug = 'violet'), ' Gary ', '123456') $$,
  'the same pair can be used by another save'
);

select lives_ok(
  $$ insert into public.saves (game_id, trainer_name, trainer_id)
     values ((select id from public.games where slug = 'sword'), 'Gary', '12345') $$,
  'a name can have many IDs'
);

select lives_ok(
  $$ insert into public.saves (game_id, trainer_name, trainer_id)
     values ((select id from public.games where slug = 'shield'), 'Ash', '012345') $$,
  'IDs are compared as written'
);

create temporary table box_of as
select s.kind::text || coalesce(':' || g.slug, '') as place, b.id
from public.storages s
join public.boxes b on b.storage_id = s.id and b.position = 0
left join public.saves sv on sv.id = s.save_id
left join public.games g on g.id = sv.game_id;

create function pg_temp.box(place text) returns uuid language sql as $$ select id from box_of where box_of.place = $1 $$;

select throws_ok(
  $$ insert into public.owned_pokemon (form_id, box_id, slot_index, ot_name, ot_id)
     values (25, pg_temp.box('home'), 0, 'Ash', '123456') $$,
  '23514',
  'The OT ID 123456 already belongs to Gary',
  'a Pokémon cannot carry a save ID under another name'
);

insert into public.owned_pokemon (id, form_id, box_id, slot_index, ot_name, ot_id)
values
  ('00000000-0000-0000-0000-0000000001b1', 25, pg_temp.box('home'), 0, 'Misty', '777777'),
  ('00000000-0000-0000-0000-0000000001b2', 906, pg_temp.box('save:scarlet'), 0, 'Gary', '123456'),
  ('00000000-0000-0000-0000-0000000001b3', 1, pg_temp.box('home'), 1, null, '888888');

select throws_ok(
  $$ insert into public.owned_pokemon (form_id, box_id, slot_index, ot_name, ot_id)
     values (4, pg_temp.box('home'), 2, 'Brock', '777777') $$,
  '23514',
  'The OT ID 777777 already belongs to Misty',
  'an ID from a traded Pokémon is also taken'
);

select throws_ok(
  $$ update public.owned_pokemon set ot_name = 'Brock' where id = '00000000-0000-0000-0000-0000000001b2' $$,
  '23514',
  'The OT ID 123456 already belongs to Gary',
  'renaming the OT of one Pokémon keeps the ID bound to its name'
);

select lives_ok(
  $$ update public.owned_pokemon set ot_name = 'Kasumi' where id = '00000000-0000-0000-0000-0000000001b1' $$,
  'the only holder of an ID can rename it'
);

select lives_ok(
  $$ update public.owned_pokemon set ot_name = 'Brock' where id = '00000000-0000-0000-0000-0000000001b3' $$,
  'an ID without a name binds to the first name given'
);

select throws_ok(
  $$ update public.saves set trainer_name = 'Blue' where id = '00000000-0000-0000-0000-0000000001a1' $$,
  '23514',
  null,
  'a save cannot rename a pair that is used elsewhere'
);

delete from public.saves where id = '00000000-0000-0000-0000-0000000001a2';

select lives_ok(
  $$ update public.saves set trainer_name = 'Blue' where id = '00000000-0000-0000-0000-0000000001a1' $$,
  'a save renames a pair held only by itself and its Pokémon'
);

select is(
  (select ot_name from public.owned_pokemon where id = '00000000-0000-0000-0000-0000000001b2'),
  'Blue',
  'the save Pokémon follow the new name'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000001b","role":"authenticated"}', true);

select lives_ok(
  $$ insert into public.saves (game_id, trainer_name, trainer_id)
     values ((select id from public.games where slug = 'scarlet'), 'Erika', '123456') $$,
  'other users keep their own IDs'
);

select * from finish();

rollback;
