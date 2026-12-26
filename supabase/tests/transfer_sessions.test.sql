begin;

select plan(16);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000c', 'brock@example.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);

insert into public.saves (id, user_id, game_id, trainer_name, trainer_id)
values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-00000000000c',
    (select id from public.games where slug = 'scarlet'), 'Brock', '3'),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-00000000000c',
    (select id from public.games where slug = 'violet'), 'Brock', '4');

create temporary table slots on commit drop as
select
  (select b.id from public.boxes b join public.storages s on s.id = b.storage_id
   where s.user_id = '00000000-0000-0000-0000-00000000000c' and s.kind = 'home' and b.position = 0) as home_box,
  (select b.id from public.boxes b join public.storages s on s.id = b.storage_id
   where s.save_id = '00000000-0000-0000-0000-0000000000d1' and b.position = 0) as save_box;

insert into public.owned_pokemon (id, user_id, form_id, box_id, slot_index)
select '00000000-0000-0000-0000-0000000000d3'::uuid, '00000000-0000-0000-0000-00000000000c'::uuid, 25, home_box, 0 from slots
union all
select '00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-00000000000c', 906, save_box, 0 from slots
union all
select '00000000-0000-0000-0000-0000000000d5', '00000000-0000-0000-0000-00000000000c', 1, home_box, 5 from slots;

select throws_ok(
  $$ select public.start_transfer_session('00000000-0000-0000-0000-0000000000d1', 'bank') $$,
  'P0001',
  null,
  'a Switch save cannot open a session with Pokémon Bank'
);

select lives_ok(
  $$ select public.start_transfer_session('00000000-0000-0000-0000-0000000000d1', 'home') $$,
  'a save opens a session with HOME'
);

select throws_ok(
  $$ select public.start_transfer_session('00000000-0000-0000-0000-0000000000d2', 'home') $$,
  'P0001',
  null,
  'only one session per user'
);

select throws_ok(
  $$ select public.update_transfer_session('[]', '{}', 7) $$,
  'P0001',
  null,
  'a stale revision is refused'
);

select is(
  (select public.update_transfer_session(
    jsonb_build_array(
      jsonb_build_object('id', '00000000-0000-0000-0000-0000000000d3',
        'from', jsonb_build_object('box', home_box, 'slot', 0), 'to', jsonb_build_object('box', save_box, 'slot', 0)),
      jsonb_build_object('id', '00000000-0000-0000-0000-0000000000d4',
        'from', jsonb_build_object('box', save_box, 'slot', 0), 'to', jsonb_build_object('box', home_box, 'slot', 0))),
    jsonb_build_object(save_box::text, 'Swapped'),
    0) from slots),
  1,
  'updating the session bumps the revision'
);

select is(
  (select count(*)::integer from public.save_form_progress where save_id = '00000000-0000-0000-0000-0000000000d1'
     and form_id = 25),
  0,
  'the save dex does not change before saving'
);

select is(
  (select box_id from public.owned_pokemon where id = '00000000-0000-0000-0000-0000000000d3'),
  (select home_box from slots),
  'staged moves do not touch the boxes'
);

select throws_ok(
  $$ select public.commit_transfer_session(0) $$,
  'P0001',
  null,
  'saving needs the current revision'
);

select lives_ok($$ select public.commit_transfer_session(1) $$, 'the session is saved');

select is(
  (select string_agg(p.id::text || '@' || (p.box_id = case p.id when '00000000-0000-0000-0000-0000000000d3' then s.save_box else s.home_box end)::text, ',' order by p.id)
   from public.owned_pokemon p, slots s
   where p.id in ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000d4')),
  '00000000-0000-0000-0000-0000000000d3@true,00000000-0000-0000-0000-0000000000d4@true',
  'saving swaps the Pokémon between HOME and the save'
);

select is(
  (select status::text from public.save_form_progress where save_id = '00000000-0000-0000-0000-0000000000d1' and form_id = 25),
  'caught',
  'saving marks the save dex'
);

select is(
  (select b.name || ':' || (select count(*) from public.transfer_sessions) from public.boxes b, slots s where b.id = s.save_box),
  'Swapped:0',
  'saving renames boxes and closes the session'
);

select public.start_transfer_session('00000000-0000-0000-0000-0000000000d1', 'home');
select public.update_transfer_session(
  jsonb_build_array(jsonb_build_object('id', '00000000-0000-0000-0000-0000000000d3',
    'from', jsonb_build_object('box', save_box, 'slot', 0), 'to', jsonb_build_object('box', home_box, 'slot', 5))),
  '{}', 0)
from slots;

select throws_ok(
  $$ select public.commit_transfer_session(1) $$,
  'P0001',
  null,
  'a destination taken by a Pokémon outside the session is a conflict'
);

select public.update_transfer_session(
  jsonb_build_array(jsonb_build_object('id', '00000000-0000-0000-0000-0000000000d3',
    'from', jsonb_build_object('box', save_box, 'slot', 0), 'to', jsonb_build_object('box', home_box, 'slot', 6))),
  '{}', 1)
from slots;
update public.owned_pokemon set slot_index = 1 where id = '00000000-0000-0000-0000-0000000000d3';

select throws_ok(
  $$ select public.commit_transfer_session(2) $$,
  'P0001',
  null,
  'a Pokémon moved outside the session is a conflict'
);

select lives_ok($$ select public.cancel_transfer_session() $$, 'the session is canceled');

select public.start_transfer_session('00000000-0000-0000-0000-0000000000d1', 'home');
delete from public.saves where id = '00000000-0000-0000-0000-0000000000d1';

select is(
  (select count(*)::integer from public.transfer_sessions),
  0,
  'deleting the save closes its session'
);

select * from finish();
rollback;
