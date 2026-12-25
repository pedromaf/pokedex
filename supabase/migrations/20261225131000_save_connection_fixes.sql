create function public.form_in_game_dex(target_form_id integer, target_game_id smallint)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.games g
    join public.pokedexes d on d.version_group_id = g.version_group_id
    join public.pokedex_entry_forms ef on ef.pokedex_id = d.id
    where g.id = target_game_id and ef.form_id = target_form_id
  );
$$;

create or replace function public.form_in_game(target_form_id integer, target_game_id smallint)
returns boolean
language sql
stable
set search_path = ''
as $$
  select public.form_in_game_dex(target_form_id, target_game_id) or not exists (
    select 1
    from public.games g
    join public.pokedexes d on d.version_group_id = g.version_group_id
    where g.id = target_game_id
  );
$$;

create or replace function public.owned_pokemon_validate()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  form_row public.forms;
  species_gender_rate smallint;
  target_storage public.storages;
  target_game public.games;
  previous_storage public.storages;
  previous_game public.games;
begin
  select * into form_row from public.forms where id = new.form_id;

  if not form_row.is_storable then
    raise exception 'Form % cannot be stored in a box', form_row.slug using errcode = '23514';
  end if;

  if form_row.gender is not null then
    if new.gender is null then
      new.gender = form_row.gender;
    elsif new.gender <> form_row.gender then
      raise exception 'Form % is always %', form_row.slug, form_row.gender using errcode = '23514';
    end if;
  else
    select gender_rate into species_gender_rate from public.species where id = form_row.species_id;
    if species_gender_rate = -1 and new.gender is not null then
      raise exception 'Form % is genderless', form_row.slug using errcode = '23514';
    elsif species_gender_rate = 0 and new.gender = 'female' then
      raise exception 'Form % is always male', form_row.slug using errcode = '23514';
    elsif species_gender_rate = 8 and new.gender = 'male' then
      raise exception 'Form % is always female', form_row.slug using errcode = '23514';
    end if;
  end if;

  if new.box_id is null then
    return new;
  end if;

  select s.* into target_storage
  from public.boxes b
  join public.storages s on s.id = b.storage_id
  where b.id = new.box_id;

  if new.slot_index >= target_storage.slots_per_box then
    raise exception 'Slot % is outside the box', new.slot_index using errcode = '23514';
  end if;

  if tg_op = 'UPDATE' and old.box_id is not null then
    select s.* into previous_storage
    from public.boxes b
    join public.storages s on s.id = b.storage_id
    where b.id = old.box_id;
  end if;

  if previous_storage.id = target_storage.id then
    if target_storage.kind = 'home' then
      new.reached_home = true;
    end if;
    return new;
  end if;

  if previous_storage.kind = 'save' then
    select g.* into previous_game
    from public.saves sv
    join public.games g on g.id = sv.game_id
    where sv.id = previous_storage.save_id;
  end if;

  if target_storage.kind = 'save' then
    select g.* into target_game
    from public.saves sv
    join public.games g on g.id = sv.game_id
    where sv.id = target_storage.save_id;

    if previous_storage.kind = 'save' then
      raise exception 'Pokémon cannot move between two saves' using errcode = 'P0001', hint = 'save_to_save';
    end if;

    if previous_storage.kind is not null then
      if (previous_storage.kind = 'home') <> (target_game.platform in ('switch', 'mobile')) then
        raise exception 'This game does not connect to that storage' using errcode = 'P0001', hint = 'wrong_connection';
      end if;
      if not target_game.receives_transfers then
        raise exception 'This game cannot receive Pokémon' using errcode = 'P0001', hint = 'game_not_receiving';
      end if;
    end if;

    if not public.form_in_game(new.form_id, target_game.id) then
      raise exception 'Form % does not exist in this game', form_row.slug using errcode = 'P0001', hint = 'form_not_in_game';
    end if;

    if previous_storage.kind is not null
      and (select vg.slug from public.version_groups vg where vg.id = target_game.version_group_id)
        = 'lets-go-pikachu-lets-go-eevee'
      and new.origin_game_id is not null
      and not exists (
        select 1
        from public.games g
        join public.version_groups vg on vg.id = g.version_group_id
        where g.id = new.origin_game_id and vg.slug in ('lets-go-pikachu-lets-go-eevee', 'pokemon-go')
      ) then
      raise exception 'Only Pokémon from Let''s Go or GO can enter this game' using errcode = 'P0001', hint = 'origin_not_in_game';
    end if;

    return new;
  end if;

  if previous_storage.kind = 'save' and (target_storage.kind = 'home') <> (previous_game.platform in ('switch', 'mobile')) then
    raise exception 'This game does not connect to that storage' using errcode = 'P0001', hint = 'wrong_connection';
  end if;

  if target_storage.kind = 'home' then
    new.reached_home = true;
    return new;
  end if;

  if new.reached_home or previous_storage.kind = 'home' then
    raise exception 'Pokémon that reached HOME cannot return to Pokémon Bank' using errcode = 'P0001', hint = 'home_to_bank';
  end if;

  if not (select vg.bank_compatible from public.version_groups vg where vg.id = form_row.introduced_in_version_group_id) then
    raise exception 'Form % cannot be stored in Pokémon Bank', form_row.slug using errcode = 'P0001', hint = 'form_not_in_bank';
  end if;

  if new.origin_game_id is not null and not (
    select vg.bank_compatible and g.platform not in ('switch', 'mobile')
    from public.games g
    join public.version_groups vg on vg.id = g.version_group_id
    where g.id = new.origin_game_id
  ) then
    raise exception 'Pokémon from this game cannot be stored in Pokémon Bank' using errcode = 'P0001', hint = 'origin_not_in_bank';
  end if;

  return new;
end;
$$;

create or replace function public.owned_pokemon_mark_save_dex()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target_save uuid;
begin
  if new.box_id is null or (tg_op = 'UPDATE' and old.box_id is not distinct from new.box_id and old.form_id = new.form_id
    and old.is_shiny = new.is_shiny) then
    return null;
  end if;

  select s.save_id into target_save
  from public.boxes b
  join public.storages s on s.id = b.storage_id
  where b.id = new.box_id;

  if target_save is null then
    return null;
  end if;

  insert into public.save_form_progress (save_id, user_id, form_id, status, shiny_caught)
  select target_save, new.user_id, new.form_id, 'caught', new.is_shiny
  from public.saves sv
  where sv.id = target_save and public.form_in_game_dex(new.form_id, sv.game_id)
  on conflict (save_id, form_id) do update
  set status = 'caught', shiny_caught = public.save_form_progress.shiny_caught or excluded.shiny_caught;

  return null;
end;
$$;
