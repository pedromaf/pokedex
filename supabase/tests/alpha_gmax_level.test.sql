begin;

select plan(5);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000b', 'misty@example.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);

select lives_ok(
  $$ insert into public.owned_pokemon (user_id, form_id, level, is_alpha, has_gigantamax)
     values ('00000000-0000-0000-0000-00000000000b', 6, 50, true, true) $$,
  'a species with a Gigantamax form can carry the factor'
);

select throws_ok(
  $$ insert into public.owned_pokemon (user_id, form_id, has_gigantamax)
     values ('00000000-0000-0000-0000-00000000000b', 16, true) $$,
  'P0001',
  null,
  'a species without a Gigantamax form is refused'
);

select throws_ok(
  $$ insert into public.owned_pokemon (user_id, form_id, level)
     values ('00000000-0000-0000-0000-00000000000b', 25, 101) $$,
  '23514',
  null,
  'a level above 100 is refused'
);

select is(
  (select (p -> 'level')::int from jsonb_array_elements(public.export_backup() -> 'pokemon') p limit 1),
  50,
  'the backup exports the level'
);

select is(
  (select (p ->> 'hasGigantamax')::boolean and (p ->> 'isAlpha')::boolean
   from jsonb_array_elements(public.export_backup() -> 'pokemon') p limit 1),
  true,
  'the backup exports the alpha and Gigantamax flags'
);

select * from finish();
rollback;
