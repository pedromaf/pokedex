create or replace function public.owned_pokemon_mark_save_dex()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target_save uuid;
begin
  if new.box_id is null or new.origin_pokedex_id is null or (
    tg_op = 'UPDATE'
    and old.box_id is not distinct from new.box_id
    and old.form_id = new.form_id
    and old.is_shiny = new.is_shiny
    and old.origin_pokedex_id is not distinct from new.origin_pokedex_id
  ) then
    return null;
  end if;

  select s.save_id into target_save
  from public.boxes b
  join public.storages s on s.id = b.storage_id
  where b.id = new.box_id;

  if target_save is null or not exists (
    select 1
    from public.saves sv
    join public.games g on g.id = sv.game_id
    join public.pokedexes d on d.version_group_id = g.version_group_id
    join public.pokedex_entry_forms ef on ef.pokedex_id = d.id
    where sv.id = target_save and d.id = new.origin_pokedex_id and ef.form_id = new.form_id
  ) then
    return null;
  end if;

  if new.origin_game_id is not null
    and not coalesce(
      (select l.save_dex_other_games from public.living_dex_settings l where l.user_id = new.user_id),
      true
    )
    and not exists (
      select 1
      from public.saves sv
      join public.games g on g.id = sv.game_id
      join public.games origin on origin.version_group_id = g.version_group_id
      where sv.id = target_save and origin.id = new.origin_game_id
    ) then
    return null;
  end if;

  if new.is_shiny then
    insert into public.save_form_progress (save_id, user_id, pokedex_id, form_id, shiny_status)
    values (target_save, new.user_id, new.origin_pokedex_id, new.form_id, 'caught')
    on conflict (save_id, pokedex_id, form_id) do update set shiny_status = 'caught';
  else
    insert into public.save_form_progress (save_id, user_id, pokedex_id, form_id, status)
    values (target_save, new.user_id, new.origin_pokedex_id, new.form_id, 'caught')
    on conflict (save_id, pokedex_id, form_id) do update set status = 'caught';
  end if;

  return null;
end;
$$;
