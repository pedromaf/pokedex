begin;

select plan(11);

insert into auth.users (id, email)
values
  ('00000000-0000-0000-0000-00000000000a', 'ash@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'gary@example.com');

create temporary table fixture as
select
  (select id from public.storages where user_id = '00000000-0000-0000-0000-00000000000a' and kind = 'bank') as bank_id,
  (select id from public.storages where user_id = '00000000-0000-0000-0000-00000000000b' and kind = 'bank') as other_bank_id,
  (select array_agg(b.id order by b.position) from public.boxes b join public.storages s on s.id = b.storage_id
   where s.user_id = '00000000-0000-0000-0000-00000000000a' and s.kind = 'bank') as bank_boxes,
  (select layout_version from public.storages
   where user_id = '00000000-0000-0000-0000-00000000000a' and kind = 'bank') as bank_version;

grant select on fixture to authenticated;

select is(
  (select array_agg(default_number order by position)::int[] from public.boxes
   where storage_id = (select bank_id from fixture))[1:3],
  array[1, 2, 3],
  'new boxes are numbered from their position'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select lives_ok(
  $$ select public.set_box_order(bank_id, array[bank_boxes[3], bank_boxes[1], bank_boxes[2]] || bank_boxes[4:]) from fixture $$,
  'the owner reorders the boxes of a storage'
);

select is(
  (select array_agg(id order by position) from public.boxes where storage_id = (select bank_id from fixture))[1:3],
  (select array[bank_boxes[3], bank_boxes[1], bank_boxes[2]] from fixture),
  'positions follow the given order'
);

select is(
  (select default_number from public.boxes where id = (select bank_boxes[3] from fixture)),
  3::smallint,
  'a box keeps its default number when it moves'
);

select is(
  (select layout_version from public.storages where id = (select bank_id from fixture)),
  (select bank_version + 1 from fixture),
  'reordering boxes bumps the layout version'
);

select throws_ok(
  $$ select public.set_box_order(bank_id, bank_boxes[1:99]) from fixture $$,
  '22023',
  null,
  'every box must be listed'
);

select throws_ok(
  $$ select public.set_box_order(bank_id, array[bank_boxes[1]] || bank_boxes[1:99]) from fixture $$,
  '22023',
  null,
  'no box may be listed twice'
);

select throws_ok(
  $$ select public.set_box_order(other_bank_id, bank_boxes) from fixture $$,
  'P0002',
  null,
  'another user''s storage cannot be reordered'
);

select lives_ok(
  $$ update public.boxes set name = 'Sixteen letters!' where id = (select bank_boxes[1] from fixture) $$,
  'box names may have 16 characters'
);

select throws_ok(
  $$ update public.boxes set name = 'Seventeen letters' where id = (select bank_boxes[1] from fixture) $$,
  '23514',
  null,
  'box names may not have more than 16 characters'
);

select throws_ok(
  $$ update public.boxes set position = 5 where id = (select bank_boxes[1] from fixture) $$,
  '42501',
  null,
  'positions change only through set_box_order'
);

select * from finish();

rollback;
