begin;

select plan(8);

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
   where s.user_id = '00000000-0000-0000-0000-00000000000b' and s.kind = 'home' and b.position = 0) as other_home_0,
  (select id from public.forms where slug = 'bulbasaur') as bulbasaur_id;

grant select on fixture to authenticated;

insert into public.owned_pokemon (id, user_id, form_id, box_id, slot_index)
select id::uuid, '00000000-0000-0000-0000-00000000000a', bulbasaur_id, home_0, slot
from fixture, (values
  ('00000000-0000-0000-0000-0000000000c1', 0),
  ('00000000-0000-0000-0000-0000000000c2', 1),
  ('00000000-0000-0000-0000-0000000000c3', 2)
) as seed (id, slot);

insert into public.owned_pokemon (id, user_id, form_id, box_id, slot_index)
select '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-00000000000b', bulbasaur_id, other_home_0, 0
from fixture;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select lives_ok(
  $$ select public.move_pokemon_group(home_0, '[{"id":"00000000-0000-0000-0000-0000000000c1","slot":1},{"id":"00000000-0000-0000-0000-0000000000c2","slot":2},{"id":"00000000-0000-0000-0000-0000000000c3","slot":3}]') from fixture $$,
  'a group shifts inside its box over its own slots'
);

select results_eq(
  $$ select slot_index::int from public.owned_pokemon where box_id = (select home_0 from fixture) order by slot_index $$,
  $$ values (1), (2), (3) $$,
  'every member lands on its slot'
);

select lives_ok(
  $$ select public.move_pokemon_group(home_1, '[{"id":"00000000-0000-0000-0000-0000000000c1","slot":10},{"id":"00000000-0000-0000-0000-0000000000c3","slot":12}]') from fixture $$,
  'a group moves to another box'
);

select results_eq(
  $$ select slot_index::int from public.owned_pokemon where box_id = (select home_1 from fixture) order by slot_index $$,
  $$ values (10), (12) $$,
  'the group keeps its spacing in the other box'
);

select throws_ok(
  $$ select public.move_pokemon_group(home_1, '[{"id":"00000000-0000-0000-0000-0000000000c2","slot":10}]') from fixture $$,
  'P0001',
  null,
  'a group cannot land on a slot taken by another Pokémon'
);

select throws_ok(
  $$ select public.move_pokemon_group(bank_0, '[{"id":"00000000-0000-0000-0000-0000000000c2","slot":0}]') from fixture $$,
  'P0001',
  null,
  'transfer rules still apply to every member'
);

select throws_ok(
  $$ select public.move_pokemon_group(home_0, '[{"id":"00000000-0000-0000-0000-0000000000d1","slot":5}]') from fixture $$,
  'P0002',
  null,
  'another user''s Pokémon cannot be moved'
);

select is(
  (select count(*)::int from public.owned_pokemon where box_id = (select home_0 from fixture)),
  1,
  'failed group moves leave nothing half done'
);

select * from finish();

rollback;
