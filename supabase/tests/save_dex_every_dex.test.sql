begin;

select plan(8);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000004a', 'elm@example.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000004a","role":"authenticated"}', true);

insert into public.saves (id, game_id, trainer_name, trainer_id)
values ('00000000-0000-0000-0000-0000000004a1', (select id from public.games where slug = 'scarlet'), 'Elm', '1');

create function pg_temp.mark(dex text, form integer) returns text language sql as $$
  select coalesce(p.status::text, '-') || '/' || coalesce(p.shiny_status::text, '-')
  from public.save_form_progress p
  where p.save_id = '00000000-0000-0000-0000-0000000004a1'
    and p.pokedex_id = (select id from public.pokedexes where slug = $1) and p.form_id = $2
$$;

create function pg_temp.dex(slug text) returns smallint language sql as $$
  select id from public.pokedexes where slug = $1
$$;

insert into public.save_form_progress (save_id, pokedex_id, form_id, status)
values ('00000000-0000-0000-0000-0000000004a1', pg_temp.dex('paldea'), 602, 'caught');

select is(pg_temp.mark('kitakami', 602), null, 'by default a mark stays in its dex');

update public.living_dex_settings set save_dex_every_dex = true;

select results_eq(
  $$ select pg_temp.mark('kitakami', 602), pg_temp.mark('blueberry', 602) $$,
  $$ values ('caught/-', 'caught/-') $$,
  'turning the setting on copies the marks to every dex of the save that lists the form'
);

insert into public.save_form_progress (save_id, pokedex_id, form_id, status)
values ('00000000-0000-0000-0000-0000000004a1', pg_temp.dex('kitakami'), 603, 'seen');

select results_eq(
  $$ select pg_temp.mark('paldea', 603), pg_temp.mark('blueberry', 603) $$,
  $$ values ('seen/-', 'seen/-') $$,
  'a manual mark spreads to the other dexes'
);

update public.save_form_progress set shiny_status = 'caught'
where save_id = '00000000-0000-0000-0000-0000000004a1' and pokedex_id = pg_temp.dex('blueberry') and form_id = 603;

select results_eq(
  $$ select pg_temp.mark('paldea', 603), pg_temp.mark('kitakami', 603) $$,
  $$ values ('seen/caught', 'seen/caught') $$,
  'only the changed column spreads'
);

delete from public.save_form_progress
where save_id = '00000000-0000-0000-0000-0000000004a1' and pokedex_id = pg_temp.dex('paldea') and form_id = 603;

select is(
  (select count(*)::integer from public.save_form_progress where form_id = 603),
  0,
  'clearing a mark clears it everywhere'
);

insert into public.owned_pokemon (form_id, box_id, slot_index, origin_pokedex_id)
values (
  604,
  (select b.id from public.boxes b join public.storages s on s.id = b.storage_id
   where s.save_id = '00000000-0000-0000-0000-0000000004a1' and b.position = 0),
  0,
  pg_temp.dex('paldea')
);

select results_eq(
  $$ select pg_temp.mark('paldea', 604), pg_temp.mark('kitakami', 604), pg_temp.mark('blueberry', 604) $$,
  $$ values ('caught/-', 'caught/-', 'caught/-') $$,
  'a stored Pokémon marks every dex that lists its form'
);

insert into public.save_form_progress (save_id, pokedex_id, form_id, status)
values ('00000000-0000-0000-0000-0000000004a1', pg_temp.dex('paldea'), 39, 'caught');

select is(
  (select count(*)::integer from public.save_form_progress where form_id = 39),
  1,
  'dexes that do not list the form are left alone'
);

update public.living_dex_settings set save_dex_every_dex = false;

update public.save_form_progress set status = 'seen'
where save_id = '00000000-0000-0000-0000-0000000004a1' and pokedex_id = pg_temp.dex('paldea') and form_id = 602;

select is(pg_temp.mark('kitakami', 602), 'caught/-', 'turning it off keeps the marks and stops spreading');

select * from finish();

rollback;
