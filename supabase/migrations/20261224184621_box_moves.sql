alter table public.owned_pokemon add column reached_home boolean not null default false;

revoke update on public.owned_pokemon from authenticated;

grant update (
  form_id, gender, is_shiny, ball_id, origin_game_id, ot_name, ot_id, nickname, notes,
  counts_for_living_dex, box_id, slot_index
) on public.owned_pokemon to authenticated;

create or replace function public.owned_pokemon_validate()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  form_row public.forms;
  species_gender_rate smallint;
  target_kind public.storage_kind;
  box_slots smallint;
  previous_kind public.storage_kind;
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

  select s.kind, s.slots_per_box into target_kind, box_slots
  from public.boxes b
  join public.storages s on s.id = b.storage_id
  where b.id = new.box_id;

  if new.slot_index >= box_slots then
    raise exception 'Slot % is outside the box', new.slot_index using errcode = '23514';
  end if;

  if target_kind = 'home' then
    new.reached_home = true;
    return new;
  end if;

  if tg_op = 'UPDATE' and old.box_id is not null then
    select s.kind into previous_kind
    from public.boxes b
    join public.storages s on s.id = b.storage_id
    where b.id = old.box_id;
  end if;

  if new.reached_home or previous_kind = 'home' then
    raise exception 'Pokémon that reached HOME cannot return to Pokémon Bank' using errcode = 'P0001', hint = 'home_to_bank';
  end if;

  if not (select vg.bank_compatible from public.version_groups vg where vg.id = form_row.introduced_in_version_group_id) then
    raise exception 'Form % cannot be stored in Pokémon Bank', form_row.slug using errcode = 'P0001', hint = 'form_not_in_bank';
  end if;

  if new.origin_game_id is not null and not (
    select vg.bank_compatible
    from public.games g
    join public.version_groups vg on vg.id = g.version_group_id
    where g.id = new.origin_game_id
  ) then
    raise exception 'Pokémon from this game cannot be stored in Pokémon Bank' using errcode = 'P0001', hint = 'origin_not_in_bank';
  end if;

  return new;
end;
$$;

create function public.bump_layout_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed_boxes uuid[];
begin
  if tg_op = 'INSERT' then
    changed_boxes = array[new.box_id];
  elsif tg_op = 'DELETE' then
    changed_boxes = array[old.box_id];
  elsif old.box_id is distinct from new.box_id or old.slot_index is distinct from new.slot_index then
    changed_boxes = array[old.box_id, new.box_id];
  else
    return null;
  end if;

  update public.storages s
  set layout_version = s.layout_version + 1
  where s.id in (select b.storage_id from public.boxes b where b.id = any (changed_boxes));

  return null;
end;
$$;

revoke execute on function public.bump_layout_version() from public, anon, authenticated;

create trigger owned_pokemon_bump_layout_version
after insert or update or delete on public.owned_pokemon
for each row execute function public.bump_layout_version();

create function public.move_pokemon(pokemon_id uuid, target_box_id uuid, target_slot smallint)
returns void
language plpgsql
set search_path = ''
as $$
declare
  moving public.owned_pokemon;
  occupant_id uuid;
begin
  select * into moving from public.owned_pokemon where id = pokemon_id for update;
  if not found then
    raise exception 'Pokémon % not found', pokemon_id using errcode = 'P0002';
  end if;

  if target_box_id is null then
    update public.owned_pokemon set box_id = null, slot_index = null where id = pokemon_id;
    return;
  end if;

  if moving.box_id = target_box_id and moving.slot_index = target_slot then
    return;
  end if;

  select id into occupant_id
  from public.owned_pokemon
  where box_id = target_box_id and slot_index = target_slot
  for update;

  if occupant_id is not null and moving.box_id is null then
    raise exception 'Slot % is occupied', target_slot using errcode = 'P0001', hint = 'slot_occupied';
  end if;

  set constraints public.owned_pokemon_slot_unique deferred;

  update public.owned_pokemon set box_id = target_box_id, slot_index = target_slot where id = pokemon_id;

  if occupant_id is not null then
    update public.owned_pokemon set box_id = moving.box_id, slot_index = moving.slot_index where id = occupant_id;
  end if;

  set constraints public.owned_pokemon_slot_unique immediate;
end;
$$;

revoke execute on function public.move_pokemon(uuid, uuid, smallint) from public, anon;
grant execute on function public.move_pokemon(uuid, uuid, smallint) to authenticated;

create function public.first_free_slot(storage public.storage_kind)
returns table (box_id uuid, slot_index smallint)
language sql
stable
set search_path = ''
as $$
  select b.id, slot::smallint
  from public.storages s
  join public.boxes b on b.storage_id = s.id
  cross join lateral generate_series(0, s.slots_per_box - 1) slot
  where s.user_id = (select auth.uid())
    and s.kind = storage
    and not exists (
      select 1 from public.owned_pokemon p where p.box_id = b.id and p.slot_index = slot
    )
  order by b.position, slot
  limit 1;
$$;

revoke execute on function public.first_free_slot(public.storage_kind) from public, anon;
grant execute on function public.first_free_slot(public.storage_kind) to authenticated;
