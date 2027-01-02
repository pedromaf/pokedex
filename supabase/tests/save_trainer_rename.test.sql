begin;

select plan(4);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000e', 'brock@example.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}', true);

insert into public.saves (id, game_id, trainer_name, trainer_id)
values
  ('00000000-0000-0000-0000-0000000000a1', (select id from public.games where slug = 'scarlet'), 'Brock', '123456'),
  ('00000000-0000-0000-0000-0000000000a2', (select id from public.games where slug = 'violet'), 'Brock', '123456');

create temporary table box_of as
select s.kind::text || coalesce(':' || g.slug, '') as place, b.id
from public.storages s
join public.boxes b on b.storage_id = s.id and b.position = 0
left join public.saves sv on sv.id = s.save_id
left join public.games g on g.id = sv.game_id;

create function pg_temp.box(place text) returns uuid language sql as $$ select id from box_of where box_of.place = $1 $$;

insert into public.owned_pokemon (id, form_id, box_id, slot_index, ot_name, ot_id)
values
  ('00000000-0000-0000-0000-0000000000b1', 906, pg_temp.box('save:scarlet'), 0, 'Brock', '123456'),
  ('00000000-0000-0000-0000-0000000000b2', 909, pg_temp.box('save:scarlet'), 1, 'Brock', '123456'),
  ('00000000-0000-0000-0000-0000000000b3', 912, pg_temp.box('save:scarlet'), 2, 'Misty', '123456'),
  ('00000000-0000-0000-0000-0000000000b4', 25, pg_temp.box('home'), 0, 'Brock', '123456'),
  ('00000000-0000-0000-0000-0000000000b5', 906, pg_temp.box('save:violet'), 0, 'Brock', '123456');

update public.saves set trainer_name = 'Brocky', trainer_id = '654321'
where id = '00000000-0000-0000-0000-0000000000a1';

select results_eq(
  $$ select id::text, ot_name, ot_id from public.owned_pokemon
     where id in ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b2') order by id $$,
  $$ values ('00000000-0000-0000-0000-0000000000b1', 'Brocky', '654321'),
            ('00000000-0000-0000-0000-0000000000b2', 'Brocky', '654321') $$,
  'Pokémon in the save with the old trainer take the new name and ID'
);

select is(
  (select ot_name from public.owned_pokemon where id = '00000000-0000-0000-0000-0000000000b3'),
  'Misty',
  'a Pokémon from another trainer keeps its OT'
);

select is(
  (select count(*)::integer from public.owned_pokemon
   where id in ('00000000-0000-0000-0000-0000000000b4', '00000000-0000-0000-0000-0000000000b5') and ot_name = 'Brock'),
  2,
  'Pokémon outside this save keep the old trainer'
);

update public.saves set trainer_id = '111111' where id = '00000000-0000-0000-0000-0000000000a1';

select is(
  (select ot_id from public.owned_pokemon where id = '00000000-0000-0000-0000-0000000000b1'),
  '111111',
  'changing only the ID updates the Pokémon that had the current pair'
);

select * from finish();

rollback;
