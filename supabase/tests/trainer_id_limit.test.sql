begin;

select plan(7);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000003a', 'gary@example.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000003a","role":"authenticated"}', true);

select throws_ok(
  $$ insert into public.saves (user_id, game_id, trainer_name, trainer_id)
     values ('00000000-0000-0000-0000-00000000003a', (select id from public.games where slug = 'x'), 'Gary', '123456') $$,
  '23514', null, 'a Generation VI save takes at most 5 digits'
);

select throws_ok(
  $$ insert into public.saves (user_id, game_id, trainer_name, trainer_id)
     values ('00000000-0000-0000-0000-00000000003a', (select id from public.games where slug = 'emerald'), 'Gary', '65536') $$,
  '23514', null, 'a Generation III TID stops at 65535'
);

select lives_ok(
  $$ insert into public.saves (id, user_id, game_id, trainer_name, trainer_id)
     values ('00000000-0000-0000-0000-00000000003b', '00000000-0000-0000-0000-00000000003a',
       (select id from public.games where slug = 'emerald'), 'Gary', '65535') $$,
  'a Generation III save takes 65535'
);

select lives_ok(
  $$ insert into public.saves (user_id, game_id, trainer_name, trainer_id)
     values ('00000000-0000-0000-0000-00000000003a', (select id from public.games where slug = 'sun'), 'Gary', '999999') $$,
  'a Generation VII save takes 6 digits'
);

select lives_ok(
  $$ update public.saves set last_opened_at = now() where id = '00000000-0000-0000-0000-00000000003b' $$,
  'opening a save does not check the TID'
);

select throws_ok(
  $$ insert into public.owned_pokemon (user_id, form_id, origin_game_id, ot_id)
     values ('00000000-0000-0000-0000-00000000003a', 25, (select id from public.games where slug = 'firered'), '70000') $$,
  '23514', null, 'an OT ID from a Generation III game stops at 65535'
);

select lives_ok(
  $$ insert into public.owned_pokemon (user_id, form_id, origin_game_id, ot_id)
     values ('00000000-0000-0000-0000-00000000003a', 25, (select id from public.games where slug = 'scarlet'), '700000') $$,
  'an OT ID from a Generation IX game takes 6 digits'
);

select * from finish();
rollback;
