begin;

select plan(3);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000001a', 'misty@example.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000001a","role":"authenticated"}', true);

insert into public.saves (id, user_id, game_id, trainer_name, trainer_id)
values ('00000000-0000-0000-0000-00000000001b', '00000000-0000-0000-0000-00000000001a',
  (select id from public.games where slug = 'scarlet'), 'Misty', '7');

select isnt(
  (select last_opened_at from public.saves where id = '00000000-0000-0000-0000-00000000001b'),
  null,
  'a new save starts with an opening time'
);

select public.start_transfer_session('00000000-0000-0000-0000-00000000001b', 'home');

select lives_ok(
  $$ update public.saves set last_opened_at = '2030-01-01T00:00:00Z'
     where id = '00000000-0000-0000-0000-00000000001b' $$,
  'opening a connected save still records the time'
);

select is(
  (select last_opened_at from public.saves where id = '00000000-0000-0000-0000-00000000001b'),
  '2030-01-01T00:00:00Z'::timestamptz,
  'the opening time is stored'
);

select * from finish();
rollback;
