begin;

select plan(16);

insert into auth.users (id, email)
values
  ('00000000-0000-0000-0000-00000000000a', 'ash@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'gary@example.com');

create temporary table fixture as
select
  (select s.id from public.storages s where s.user_id = '00000000-0000-0000-0000-00000000000a' and s.kind = 'home') as home,
  (select b.id from public.boxes b join public.storages s on s.id = b.storage_id
   where s.user_id = '00000000-0000-0000-0000-00000000000a' and s.kind = 'home' and b.position = 0) as home_0,
  (select b.id from public.boxes b join public.storages s on s.id = b.storage_id
   where s.user_id = '00000000-0000-0000-0000-00000000000a' and s.kind = 'home' and b.position = 1) as home_1,
  (select b.id from public.boxes b join public.storages s on s.id = b.storage_id
   where s.user_id = '00000000-0000-0000-0000-00000000000a' and s.kind = 'bank' and b.position = 0) as bank_0,
  (select s.id from public.storages s where s.user_id = '00000000-0000-0000-0000-00000000000b' and s.kind = 'home') as other_home,
  (select id from public.forms where slug = 'bulbasaur') as bulbasaur_id;

grant select on fixture to authenticated;

insert into public.owned_pokemon (id, user_id, form_id, box_id, slot_index)
select id::uuid, '00000000-0000-0000-0000-00000000000a', bulbasaur_id, home_0, slot
from fixture, (values
  ('00000000-0000-0000-0000-0000000000c1', 0),
  ('00000000-0000-0000-0000-0000000000c2', 1),
  ('00000000-0000-0000-0000-0000000000c3', 2)
) as seed (id, slot);

insert into public.layout_drafts (id, user_id, storage_id, name, base_layout_version, box_order)
select '00000000-0000-0000-0000-0000000000e9', '00000000-0000-0000-0000-00000000000b', other_home, 'Gary', 0, '{}'
from fixture;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

create temporary table drafts (label text, id uuid) on commit drop;

insert into drafts
select 'first', (public.create_layout_draft(home, 'Teste')).id from fixture;

select is(
  (select jsonb_array_length(placements) from public.layout_drafts where id = (select id from drafts where label = 'first')),
  3,
  'a draft snapshots every boxed Pokémon of the storage'
);

select is(
  (select cardinality(box_order) from public.layout_drafts where id = (select id from drafts where label = 'first')),
  300,
  'a draft snapshots the order of every box'
);

select is(
  (select d.base_layout_version = s.layout_version
   from public.layout_drafts d join public.storages s on s.id = d.storage_id
   where d.id = (select id from drafts where label = 'first')),
  true,
  'a draft records the layout version it started from'
);

select is(
  (select count(*)::integer from public.layout_drafts where id = '00000000-0000-0000-0000-0000000000e9'),
  0,
  'users do not see drafts of other users'
);

select throws_ok(
  $$ select public.apply_layout_draft('00000000-0000-0000-0000-0000000000e9') $$,
  'P0002',
  null,
  'users cannot apply drafts of other users'
);

update public.layout_drafts
set placements = ('[{"id":"00000000-0000-0000-0000-0000000000c1","box":"' || (select home_1 from fixture) || '","slot":4},'
  || '{"id":"00000000-0000-0000-0000-0000000000c2","box":"' || (select home_0 from fixture) || '","slot":0},'
  || '{"id":"00000000-0000-0000-0000-0000000000c3","box":"' || (select home_0 from fixture) || '","slot":1}]')::jsonb
where id = (select id from drafts where label = 'first');

select is(
  public.apply_layout_draft((select id from drafts where label = 'first')),
  'applied',
  'an unchanged layout applies the draft'
);

select results_eq(
  $$ select id::text, box_id = (select home_1 from fixture), slot_index::integer
     from public.owned_pokemon where user_id = '00000000-0000-0000-0000-00000000000a' order by id $$,
  $$ values ('00000000-0000-0000-0000-0000000000c1', true, 4),
            ('00000000-0000-0000-0000-0000000000c2', false, 0),
            ('00000000-0000-0000-0000-0000000000c3', false, 1) $$,
  'applying moves every Pokémon to its planned slot'
);

select is(
  (select count(*)::integer from public.layout_drafts where id = (select id from drafts where label = 'first')),
  0,
  'an applied draft is removed'
);

insert into drafts
select 'second', (public.create_layout_draft(home, 'Conflito')).id from fixture;

update public.layout_drafts
set placements = ('[{"id":"00000000-0000-0000-0000-0000000000c2","box":"' || (select home_0 from fixture) || '","slot":5}]')::jsonb,
    box_order = (select array[box_order[2], box_order[1]] || box_order[3:] from public.layout_drafts
                 where id = (select id from drafts where label = 'second'))
where id = (select id from drafts where label = 'second');

insert into public.owned_pokemon (id, form_id, box_id, slot_index)
select '00000000-0000-0000-0000-0000000000c4', bulbasaur_id, home_0, 5 from fixture;

select is(
  public.apply_layout_draft((select id from drafts where label = 'second')),
  'conflict',
  'a layout that changed after the draft reports a conflict'
);

select is(
  (select slot_index::integer from public.owned_pokemon where id = '00000000-0000-0000-0000-0000000000c2'),
  0,
  'a conflict leaves the real layout untouched'
);

select is(
  public.apply_layout_draft((select id from drafts where label = 'second'), true),
  'applied',
  'forcing applies a draft over a changed layout'
);

select results_eq(
  $$ select id::text, slot_index::integer from public.owned_pokemon
     where id in ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000c4') order by id $$,
  $$ values ('00000000-0000-0000-0000-0000000000c2', 5), ('00000000-0000-0000-0000-0000000000c4', 0) $$,
  'a Pokémon added after the draft moves to the first free slot when the draft takes its place'
);

select is(
  (select position::integer from public.boxes where id = (select home_0 from fixture)),
  1,
  'applying a draft applies its box order'
);

insert into drafts
select 'outside', (public.create_layout_draft(home, 'Fora')).id from fixture;

update public.layout_drafts
set placements = ('[{"id":"00000000-0000-0000-0000-0000000000c2","box":"' || (select bank_0 from fixture) || '","slot":0}]')::jsonb
where id = (select id from drafts where label = 'outside');

select throws_ok(
  $$ select public.apply_layout_draft((select id from drafts where label = 'outside')) $$,
  '22023',
  null,
  'a draft cannot place Pokémon in another storage'
);

insert into drafts
select 'twice', (public.create_layout_draft(home, 'Duplo')).id from fixture;

update public.layout_drafts
set placements = ('[{"id":"00000000-0000-0000-0000-0000000000c2","box":"' || (select home_0 from fixture) || '","slot":9},'
  || '{"id":"00000000-0000-0000-0000-0000000000c3","box":"' || (select home_0 from fixture) || '","slot":9}]')::jsonb
where id = (select id from drafts where label = 'twice');

select throws_ok(
  $$ select public.apply_layout_draft((select id from drafts where label = 'twice')) $$,
  'P0001',
  null,
  'a draft cannot put two Pokémon in one slot'
);

select is(
  (select slot_index::integer from public.owned_pokemon where id = '00000000-0000-0000-0000-0000000000c3'),
  1,
  'a failed apply changes nothing'
);

select * from finish();
rollback;
