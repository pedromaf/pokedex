begin;

select plan(7);

insert into auth.users (id, email)
values
  ('00000000-0000-0000-0000-00000000000a', 'ash@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'gary@example.com');

insert into public.saves (id, user_id, game_id, trainer_name, trainer_id)
values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000a',
    (select id from public.games where slug = 'legends-za'), 'Ash', '1'),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-00000000000a',
    (select id from public.games where slug = 'scarlet'), 'Ash', '2');

select is(
  (select count(*)::int from public.mega_dex_entries),
  97,
  'the Mega Evolution Pokédex lists every Mega form of Legends: Z-A'
);

select is(
  (select count(*)::int from public.mega_dex_entries e join public.forms f on f.id = e.form_id where f.kind <> 'mega'),
  0,
  'every entry is a Mega Evolution'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

select lives_ok(
  $$ insert into public.save_mega_progress (save_id, form_id, status)
     values ('00000000-0000-0000-0000-0000000000e1', (select id from public.forms where slug = 'clefable-mega'), 'caught') $$,
  'a Legends: Z-A save records Mega progress'
);

select throws_ok(
  $$ insert into public.save_mega_progress (save_id, form_id, status)
     values ('00000000-0000-0000-0000-0000000000e2', (select id from public.forms where slug = 'clefable-mega'), 'seen') $$,
  '23514',
  null,
  'other games have no Mega Evolution Pokédex'
);

select throws_ok(
  $$ insert into public.save_mega_progress (save_id, form_id)
     values ('00000000-0000-0000-0000-0000000000e1', (select id from public.forms where slug = 'gengar-mega')) $$,
  '23514',
  null,
  'Mega progress needs a normal or a shiny status'
);

select throws_ok(
  $$ insert into public.save_mega_progress (save_id, form_id, status)
     values ('00000000-0000-0000-0000-0000000000e1', (select id from public.forms where slug = 'charizard'), 'seen') $$,
  '23503',
  null,
  'only Mega Evolution Pokédex entries can be marked'
);

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);

select is(
  (select count(*)::int from public.save_mega_progress),
  0,
  'users only see their own Mega progress'
);

select * from finish();

rollback;
