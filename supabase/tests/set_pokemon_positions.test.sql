begin;

select plan(3);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000c', 'brock@example.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);

create temporary table ids (name text, id uuid, box uuid) on commit drop;
insert into ids
select 'first', gen_random_uuid(), b.id from public.boxes b
join public.storages s on s.id = b.storage_id
where s.user_id = '00000000-0000-0000-0000-00000000000c' and s.kind = 'home' and b.position = 0;
insert into ids select 'second', gen_random_uuid(), box from ids;

insert into public.owned_pokemon (id, user_id, form_id, box_id, slot_index)
select id, '00000000-0000-0000-0000-00000000000c', 1, box, case name when 'first' then 0 else 1 end from ids;

select lives_ok(
  $$ select public.set_pokemon_positions((
       select jsonb_agg(jsonb_build_object('id', id, 'box', box, 'slot', case name when 'first' then 1 else 0 end))
       from ids)) $$,
  'two Pokémon can trade places in one call'
);

select is(
  (select slot_index from public.owned_pokemon where id = (select id from ids where name = 'first')),
  1::smallint,
  'the first Pokémon took the second slot'
);

select throws_ok(
  $$ select public.set_pokemon_positions((
       select jsonb_agg(jsonb_build_object('id', id, 'box', box, 'slot', 5)) from ids)) $$,
  'P0001',
  null,
  'two Pokémon cannot land in the same slot'
);

select * from finish();
rollback;
