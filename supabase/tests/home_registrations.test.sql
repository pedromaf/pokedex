begin;

select plan(14);

insert into auth.users (id, email)
values
  ('00000000-0000-0000-0000-00000000000a', 'ash@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'gary@example.com');

create temporary table fixture as
select
  (select b.id from public.boxes b join public.storages s on s.id = b.storage_id
   where s.user_id = '00000000-0000-0000-0000-00000000000a' and s.kind = 'home' and b.position = 0) as home_0,
  (select b.id from public.boxes b join public.storages s on s.id = b.storage_id
   where s.user_id = '00000000-0000-0000-0000-00000000000a' and s.kind = 'bank' and b.position = 0) as bank_0,
  (select b.id from public.boxes b join public.storages s on s.id = b.storage_id
   where s.user_id = '00000000-0000-0000-0000-00000000000b' and s.kind = 'home' and b.position = 0) as other_home_0,
  (select id from public.games where slug = 'x') as x,
  (select id from public.games where slug = 'y') as y;

grant select on fixture to authenticated;

insert into public.owned_pokemon (id, user_id, form_id, is_shiny, origin_game_id, box_id, slot_index)
select '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a', 25, true, x, home_0, 0
from fixture;

insert into public.owned_pokemon (user_id, form_id, origin_game_id, box_id, slot_index)
select '00000000-0000-0000-0000-00000000000a', 1, x, bank_0, 0
from fixture;

insert into public.owned_pokemon (user_id, form_id, box_id, slot_index)
select '00000000-0000-0000-0000-00000000000b', 7, other_home_0, 0 from fixture;

select is(
  (select count(*)::integer from public.home_registrations r, fixture f
   where r.user_id = '00000000-0000-0000-0000-00000000000a' and r.form_id = 25 and r.is_shiny
     and r.origin_game_id = f.x),
  1,
  'a Pokémon placed in HOME registers its form, shiny and origin game'
);

select is(
  (select count(*)::integer from public.home_registrations
   where user_id = '00000000-0000-0000-0000-00000000000a' and form_id = 1),
  0,
  'a Pokémon in the Bank is not registered'
);

update public.owned_pokemon set box_id = null, slot_index = null
where id = '00000000-0000-0000-0000-0000000000c1';
delete from public.owned_pokemon where id = '00000000-0000-0000-0000-0000000000c1';

select is(
  (select count(*)::integer from public.home_registrations
   where user_id = '00000000-0000-0000-0000-00000000000a' and form_id = 25),
  1,
  'the registration stays after the Pokémon leaves HOME and is deleted'
);

insert into public.owned_pokemon (id, user_id, form_id, box_id, slot_index)
select '00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-00000000000a', 4, home_0, 1
from fixture;
insert into public.owned_pokemon (user_id, form_id, box_id, slot_index)
select '00000000-0000-0000-0000-00000000000a', 4, home_0, 2
from fixture;
update public.owned_pokemon set origin_game_id = (select y from fixture)
where id = '00000000-0000-0000-0000-0000000000c2';

select is(
  (select array_agg(g.slug order by g.slug nulls first)::text from public.home_registrations r
   left join public.games g on g.id = r.origin_game_id
   where r.user_id = '00000000-0000-0000-0000-00000000000a' and r.form_id = 4),
  '{NULL,y}',
  'copies without an origin register once, and a new origin adds a registration'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select is(
  (select count(*)::integer from public.home_registrations),
  3,
  'users only see their own registrations'
);

select throws_ok(
  $$ insert into public.home_registrations (form_id, is_shiny) values (150, false) $$,
  '42501',
  null,
  'registrations are not written by hand'
);

create temporary table snapshot as select public.export_backup() as backup;

select is(
  (select jsonb_array_length(backup -> 'homeRegistry') from snapshot),
  3,
  'the backup keeps the HOME registrations'
);

delete from public.home_registrations where form_id = 25;

select is(
  (select count(*)::integer from public.home_registrations where form_id = 25),
  0,
  'users remove their own registrations'
);

select public.import_backup(backup) from snapshot;

select is(
  (select count(*)::integer from public.home_registrations),
  3,
  'importing restores the registrations of the backup'
);

select public.import_backup(backup - 'homeRegistry') from snapshot;

select is(
  (select count(*)::integer from public.home_registrations),
  2,
  'an older backup registers the Pokémon that reached HOME'
);

insert into public.owned_pokemon (user_id, form_id, origin_game_id, origin_pokedex_id, box_id, slot_index)
select
  '00000000-0000-0000-0000-00000000000a', 194,
  (select id from public.games where slug = 'scarlet'),
  (select id from public.pokedexes where slug = dex),
  f.home_0, slot
from fixture f, (values ('kitakami', 10), ('paldea', 11)) as origins (dex, slot);

insert into public.owned_pokemon (user_id, form_id, origin_game_id, box_id, slot_index)
select '00000000-0000-0000-0000-00000000000a', 196, (select id from public.games where slug = 'scarlet'), f.home_0, 12
from fixture f;

select is(
  (select array_agg(d.slug order by d.slug)::text from public.home_registrations r
   join public.pokedexes d on d.id = r.origin_pokedex_id
   where r.form_id = 194),
  '{kitakami,paldea}',
  'each origin dex registers apart'
);

select ok(
  (select r.origin_dex_national and r.origin_pokedex_id is null from public.home_registrations r where r.form_id = 196),
  'a Pokémon from the National dex registers as National'
);

delete from snapshot;
insert into snapshot select public.export_backup();

select is(
  (select array_agg(entry ->> 'originDex' order by entry ->> 'originDex')::text
   from snapshot, jsonb_array_elements(backup -> 'homeRegistry') as rows (entry)
   where (entry ->> 'form')::integer = 194),
  '{kitakami,paldea}',
  'the backup keeps the origin dex of each registration'
);

select public.import_backup(backup) from snapshot;

select is(
  (select array_agg(coalesce(d.slug, 'national') order by d.slug)::text from public.home_registrations r
   left join public.pokedexes d on d.id = r.origin_pokedex_id
   where r.form_id in (194, 196) and (r.origin_pokedex_id is not null or r.origin_dex_national)),
  '{kitakami,paldea,national}',
  'importing restores the origin dex of the registrations'
);

select * from finish();
rollback;
