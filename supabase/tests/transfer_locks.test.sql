begin;

select plan(13);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000e', 'erika@example.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}', true);

insert into public.saves (id, user_id, game_id, trainer_name, trainer_id)
values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000e',
    (select id from public.games where slug = 'scarlet'), 'Erika', '5'),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-00000000000e',
    (select id from public.games where slug = 'violet'), 'Erika', '6');

create temporary table slots on commit drop as
select
  (select s.id from public.storages s
   where s.user_id = '00000000-0000-0000-0000-00000000000e' and s.kind = 'home') as home,
  (select b.id from public.boxes b join public.storages s on s.id = b.storage_id
   where s.user_id = '00000000-0000-0000-0000-00000000000e' and s.kind = 'home' and b.position = 0) as home_box,
  (select b.id from public.boxes b join public.storages s on s.id = b.storage_id
   where s.user_id = '00000000-0000-0000-0000-00000000000e' and s.kind = 'bank' and b.position = 0) as bank_box,
  (select b.id from public.boxes b join public.storages s on s.id = b.storage_id
   where s.save_id = '00000000-0000-0000-0000-0000000000c1' and b.position = 0) as save_box,
  (select b.id from public.boxes b join public.storages s on s.id = b.storage_id
   where s.save_id = '00000000-0000-0000-0000-0000000000c2' and b.position = 0) as other_box;

insert into public.owned_pokemon (id, user_id, form_id, box_id, slot_index)
select '00000000-0000-0000-0000-0000000000c3'::uuid, '00000000-0000-0000-0000-00000000000e'::uuid, 25, home_box, 0 from slots
union all
select '00000000-0000-0000-0000-0000000000c4', '00000000-0000-0000-0000-00000000000e', 906, save_box, 0 from slots
union all
select '00000000-0000-0000-0000-0000000000c5', '00000000-0000-0000-0000-00000000000e', 909, other_box, 0 from slots;

select public.start_transfer_session('00000000-0000-0000-0000-0000000000c1', 'home');

select throws_ok(
  $$ insert into public.owned_pokemon (user_id, form_id, box_id, slot_index)
     select '00000000-0000-0000-0000-00000000000e', 1, home_box, 1 from slots $$,
  'P0001', null, 'no Pokémon can be added to HOME while it is connected'
);

select throws_ok(
  $$ insert into public.owned_pokemon (user_id, form_id, box_id, slot_index)
     select '00000000-0000-0000-0000-00000000000e', 25, save_box, 1 from slots $$,
  'P0001', null, 'no Pokémon can be added to the connected save'
);

select throws_ok(
  $$ update public.owned_pokemon set slot_index = 2 where id = '00000000-0000-0000-0000-0000000000c3' $$,
  'P0001', null, 'a HOME Pokémon cannot move outside the session'
);

select throws_ok(
  $$ update public.owned_pokemon set nickname = 'Sprig' where id = '00000000-0000-0000-0000-0000000000c4' $$,
  'P0001', null, 'a Pokémon in the connected save cannot be edited'
);

select throws_ok(
  $$ delete from public.owned_pokemon where id = '00000000-0000-0000-0000-0000000000c3' $$,
  'P0001', null, 'a HOME Pokémon cannot be deleted'
);

select throws_ok(
  $$ update public.boxes set name = 'Locked' where id = (select home_box from slots) $$,
  'P0001', null, 'a HOME box cannot be renamed'
);

select throws_ok(
  $$ select public.set_box_order(home, array(
       select b.id from public.boxes b where b.storage_id = home order by b.position desc)) from slots $$,
  'P0001', null, 'HOME boxes cannot be reordered'
);

select throws_ok(
  $$ update public.owned_pokemon set box_id = (select home_box from slots), slot_index = 5
     where id = '00000000-0000-0000-0000-0000000000c5' $$,
  'P0001', null, 'another save cannot send a Pokémon into the connected HOME'
);

select lives_ok(
  $$ insert into public.owned_pokemon (user_id, form_id, box_id, slot_index)
     select '00000000-0000-0000-0000-00000000000e', 912, other_box, 1 from slots $$,
  'a save outside the session stays editable'
);

select lives_ok(
  $$ insert into public.owned_pokemon (user_id, form_id, box_id, slot_index)
     select '00000000-0000-0000-0000-00000000000e', 25, bank_box, 0 from slots $$,
  'Pokémon Bank stays editable during a HOME session'
);

select public.update_transfer_session(
  jsonb_build_array(jsonb_build_object('id', '00000000-0000-0000-0000-0000000000c3',
    'from', jsonb_build_object('box', home_box, 'slot', 0), 'to', jsonb_build_object('box', save_box, 'slot', 1))),
  '{}', 0)
from slots;

select lives_ok($$ select public.commit_transfer_session(1) $$, 'the session itself still saves its moves');

select lives_ok(
  $$ insert into public.owned_pokemon (user_id, form_id, box_id, slot_index)
     select '00000000-0000-0000-0000-00000000000e', 1, home_box, 0 from slots $$,
  'HOME is editable again after saving'
);

select public.start_transfer_session('00000000-0000-0000-0000-0000000000c1', 'home');
reset role;

select lives_ok(
  $$ delete from auth.users where id = '00000000-0000-0000-0000-00000000000e' $$,
  'an account with an open session can still be deleted'
);

select * from finish();
rollback;
