begin;

select plan(6);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000002a', 'brock@example.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000002a","role":"authenticated"}', true);

select throws_ok(
  $$ insert into public.saves (user_id, game_id, trainer_name, trainer_id)
     values ('00000000-0000-0000-0000-00000000002a', (select id from public.games where slug = 'emerald'),
       'Brockman', '1') $$,
  '23514', null, 'a Generation III save takes at most 7 characters'
);

select lives_ok(
  $$ insert into public.saves (id, user_id, game_id, trainer_name, trainer_id)
     values ('00000000-0000-0000-0000-00000000002b', '00000000-0000-0000-0000-00000000002a',
       (select id from public.games where slug = 'emerald'), 'Brock12', '1') $$,
  'a 7 character name fits a Generation III save'
);

select lives_ok(
  $$ insert into public.saves (user_id, game_id, trainer_name, trainer_id)
     values ('00000000-0000-0000-0000-00000000002a', (select id from public.games where slug = 'scarlet'),
       'BrockPewter1', '2') $$,
  'a Generation IX save takes 12 characters'
);

select throws_ok(
  $$ update public.saves set trainer_name = 'Brock Pewter'
     where id = '00000000-0000-0000-0000-00000000002b' $$,
  '23514', null, 'renaming a Generation III save keeps the limit'
);

select throws_ok(
  $$ insert into public.owned_pokemon (user_id, form_id, origin_game_id, ot_name)
     values ('00000000-0000-0000-0000-00000000002a', 25, (select id from public.games where slug = 'firered'),
       'Brockman') $$,
  '23514', null, 'an OT from a Generation III game takes at most 7 characters'
);

select lives_ok(
  $$ insert into public.owned_pokemon (user_id, form_id, origin_game_id, ot_name)
     values ('00000000-0000-0000-0000-00000000002a', 25, (select id from public.games where slug = 'x'),
       'BrockPewter1') $$,
  'an OT from a Generation VI game takes 12 characters'
);

select * from finish();
rollback;
