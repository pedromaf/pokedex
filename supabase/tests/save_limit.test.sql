begin;

select plan(3);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000c', 'brock@example.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);

insert into public.saves (game_id, trainer_name, trainer_id)
select 40, 'Scarlet', n::text from generate_series(1, 5) n;

select throws_ok(
  $$ insert into public.saves (game_id, trainer_name, trainer_id) values (40, 'Scarlet', '6') $$,
  'P0001',
  'A game holds at most 5 saves',
  'a sixth save of the same game is refused'
);

select lives_ok(
  $$ insert into public.saves (game_id, trainer_name, trainer_id) values (41, 'Violet', '1') $$,
  'another game still takes saves'
);

select throws_ok(
  $$ update public.saves set game_id = 40 where name = 'Violet (1)' $$,
  'P0001',
  'A game holds at most 5 saves',
  'moving a save into a full game is refused'
);

select * from finish();
rollback;
