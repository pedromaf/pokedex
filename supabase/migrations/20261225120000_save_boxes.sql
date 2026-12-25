alter table public.storages
  add column save_id uuid,
  add constraint storages_save_fkey foreign key (save_id, user_id)
    references public.saves (id, user_id) on delete cascade,
  add constraint storages_save_matches_kind check ((kind = 'save') = (save_id is not null));

alter table public.storages drop constraint storages_user_id_kind_key;

create unique index storages_user_id_kind_key on public.storages (user_id, kind) where save_id is null;
create unique index storages_save_id_key on public.storages (save_id) where save_id is not null;

create function public.create_save_storage()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_storage_id uuid;
begin
  insert into public.storages (user_id, kind, save_id, box_count, slots_per_box)
  select new.user_id, 'save', new.id, g.box_count, g.slots_per_box
  from public.games g
  where g.id = new.game_id
  returning id into new_storage_id;

  insert into public.boxes (user_id, storage_id, position)
  select new.user_id, s.id, p
  from public.storages s
  cross join lateral generate_series(0, s.box_count - 1) p
  where s.id = new_storage_id;

  return new;
end;
$$;

revoke execute on function public.create_save_storage() from public, anon, authenticated;

create trigger saves_create_storage
after insert on public.saves
for each row execute function public.create_save_storage();

create function public.delete_save_pokemon()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.owned_pokemon o
  using public.boxes b, public.storages s
  where o.box_id = b.id and b.storage_id = s.id and s.save_id = old.id;
  return old;
end;
$$;

revoke execute on function public.delete_save_pokemon() from public, anon, authenticated;

create trigger saves_delete_pokemon
before delete on public.saves
for each row execute function public.delete_save_pokemon();

insert into public.storages (user_id, kind, save_id, box_count, slots_per_box)
select s.user_id, 'save', s.id, g.box_count, g.slots_per_box
from public.saves s
join public.games g on g.id = s.game_id
where not exists (select 1 from public.storages st where st.save_id = s.id);

insert into public.boxes (user_id, storage_id, position)
select s.user_id, s.id, p
from public.storages s
cross join lateral generate_series(0, s.box_count - 1) p
where s.kind = 'save'
on conflict (storage_id, position) do nothing;

create function public.form_in_game(target_form_id integer, target_game_id smallint)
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
      if (previous_storage.kind = 'home') <> (target_game.platform = 'switch') then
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

  if previous_storage.kind = 'save' and (target_storage.kind = 'home') <> (previous_game.platform = 'switch') then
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
    select vg.bank_compatible and g.platform <> 'switch'
    from public.games g
    join public.version_groups vg on vg.id = g.version_group_id
    where g.id = new.origin_game_id
  ) then
    raise exception 'Pokémon from this game cannot be stored in Pokémon Bank' using errcode = 'P0001', hint = 'origin_not_in_bank';
  end if;

  return new;
end;
$$;

create function public.owned_pokemon_mark_save_dex()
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
  where sv.id = target_save and public.form_in_game(new.form_id, sv.game_id)
  on conflict (save_id, form_id) do update
  set status = 'caught', shiny_caught = public.save_form_progress.shiny_caught or excluded.shiny_caught;

  return null;
end;
$$;

create trigger owned_pokemon_mark_save_dex
after insert or update of box_id, form_id, is_shiny on public.owned_pokemon
for each row execute function public.owned_pokemon_mark_save_dex();

create or replace function public.first_free_slot(storage public.storage_kind)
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
    and s.save_id is null
    and not exists (
      select 1 from public.owned_pokemon p where p.box_id = b.id and p.slot_index = slot
    )
  order by b.position, slot
  limit 1;
$$;

create or replace function public.export_backup()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with numbered_saves as (
    select s.id, row_number() over (order by s.created_at, s.id) as key
    from public.saves s
    where s.user_id = (select auth.uid())
  )
  select jsonb_build_object(
    'format', 'pokedex-backup',
    'version', 1,
    'exportedAt', now(),
    'livingDex', (
      select jsonb_build_object('normalKinds', to_jsonb(l.normal_kinds), 'shinyKinds', to_jsonb(l.shiny_kinds))
      from public.living_dex_settings l
      where l.user_id = (select auth.uid())
    ),
    'saves', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'key', (select n.key from numbered_saves n where n.id = s.id),
          'game', g.slug,
          'name', s.name,
          'trainerName', s.trainer_name,
          'trainerId', s.trainer_id,
          'notes', s.notes,
          'createdAt', s.created_at,
          'boxes', coalesce((
            select jsonb_agg(jsonb_build_object('number', b.default_number, 'name', b.name) order by b.position)
            from public.storages st
            join public.boxes b on b.storage_id = st.id
            where st.save_id = s.id
          ), '[]'::jsonb),
          'progress', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'form', p.form_id,
                'status', p.status,
                'shinyCaught', p.shiny_caught
              )
              order by p.form_id
            )
            from public.save_form_progress p
            where p.save_id = s.id
          ), '[]'::jsonb)
        )
        order by s.created_at, s.id
      )
      from public.saves s
      join public.games g on g.id = s.game_id
      where s.user_id = (select auth.uid())
    ), '[]'::jsonb),
    'storages', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'kind', st.kind,
          'boxes', (
            select jsonb_agg(jsonb_build_object('number', b.default_number, 'name', b.name) order by b.position)
            from public.boxes b
            where b.storage_id = st.id
          )
        )
        order by st.kind
      )
      from public.storages st
      where st.user_id = (select auth.uid()) and st.save_id is null
    ), '[]'::jsonb),
    'pokemon', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'form', o.form_id,
          'gender', o.gender,
          'isShiny', o.is_shiny,
          'level', o.level,
          'isAlpha', o.is_alpha,
          'hasGigantamax', o.has_gigantamax,
          'ball', ball.slug,
          'origin', origin.slug,
          'originDex', origin_dex.slug,
          'originDexNational', o.origin_dex_national,
          'otName', o.ot_name,
          'otId', o.ot_id,
          'nickname', o.nickname,
          'notes', o.notes,
          'countsForLivingDex', o.counts_for_living_dex,
          'reachedHome', o.reached_home,
          'storage', st.kind,
          'save', (select n.key from numbered_saves n where n.id = st.save_id),
          'box', b.default_number,
          'slot', o.slot_index,
          'createdAt', o.created_at
        )
        order by st.kind nulls last, st.save_id nulls first, b.position nulls last, o.slot_index nulls last, o.created_at, o.id
      )
      from public.owned_pokemon o
      left join public.balls ball on ball.id = o.ball_id
      left join public.games origin on origin.id = o.origin_game_id
      left join public.pokedexes origin_dex on origin_dex.id = o.origin_pokedex_id
      left join public.boxes b on b.id = o.box_id
      left join public.storages st on st.id = b.storage_id
      where o.user_id = (select auth.uid())
    ), '[]'::jsonb)
  );
$$;

create or replace function public.import_backup(backup jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  storage_entry jsonb;
  storage_row public.storages;
  save_entry jsonb;
  new_save_id uuid;
  save_ids jsonb := '{}'::jsonb;
  imported_saves integer := 0;
  imported_pokemon integer := 0;
begin
  if uid is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  if backup ->> 'format' is distinct from 'pokedex-backup' or (backup ->> 'version')::integer is distinct from 1 then
    raise exception 'Not a Pokédex backup' using errcode = '22023', hint = 'backup_invalid';
  end if;

  delete from public.layout_drafts where user_id = uid;
  delete from public.owned_pokemon where user_id = uid;
  delete from public.saves where user_id = uid;

  for storage_entry in select value from jsonb_array_elements(coalesce(backup -> 'storages', '[]'::jsonb))
  loop
    select * into storage_row
    from public.storages
    where user_id = uid and save_id is null and kind = (storage_entry ->> 'kind')::public.storage_kind
    for update;
    if not found then
      raise exception 'Unknown storage %', storage_entry ->> 'kind' using errcode = '22023', hint = 'backup_invalid';
    end if;

    perform public.import_box_layout(storage_row.id, storage_entry -> 'boxes');
  end loop;

  for save_entry in select value from jsonb_array_elements(coalesce(backup -> 'saves', '[]'::jsonb))
  loop
    insert into public.saves (user_id, game_id, name, trainer_name, trainer_id, notes, created_at)
    values (
      uid,
      (select id from public.games where slug = save_entry ->> 'game'),
      save_entry ->> 'name',
      save_entry ->> 'trainerName',
      save_entry ->> 'trainerId',
      save_entry ->> 'notes',
      coalesce((save_entry ->> 'createdAt')::timestamptz, now())
    )
    returning id into new_save_id;

    if save_entry ->> 'key' is not null then
      save_ids := save_ids || jsonb_build_object(save_entry ->> 'key', new_save_id);
    end if;

    if jsonb_typeof(save_entry -> 'boxes') = 'array' then
      perform public.import_box_layout(
        (select st.id from public.storages st where st.save_id = new_save_id),
        save_entry -> 'boxes'
      );
    end if;

    insert into public.save_form_progress (save_id, user_id, form_id, status, shiny_caught)
    select
      new_save_id,
      uid,
      (entry ->> 'form')::integer,
      (entry ->> 'status')::public.dex_status,
      coalesce((entry ->> 'shinyCaught')::boolean, false)
    from jsonb_array_elements(coalesce(save_entry -> 'progress', '[]'::jsonb)) as rows (entry);

    imported_saves := imported_saves + 1;
  end loop;

  insert into public.owned_pokemon (
    user_id, form_id, gender, is_shiny, level, is_alpha, has_gigantamax, ball_id, origin_game_id, origin_pokedex_id, origin_dex_national, ot_name, ot_id, nickname, notes,
    counts_for_living_dex, reached_home, box_id, slot_index, created_at
  )
  select
    uid,
    (entry ->> 'form')::integer,
    (entry ->> 'gender')::public.form_gender,
    coalesce((entry ->> 'isShiny')::boolean, false),
    (entry ->> 'level')::smallint,
    coalesce((entry ->> 'isAlpha')::boolean, false),
    coalesce((entry ->> 'hasGigantamax')::boolean, false),
    (select id from public.balls where slug = entry ->> 'ball'),
    (select id from public.games where slug = entry ->> 'origin'),
    (
      select d.id
      from public.pokedexes d
      join public.games g on g.version_group_id = d.version_group_id
      where d.slug = entry ->> 'originDex' and g.slug = entry ->> 'origin'
    ),
    coalesce((entry ->> 'originDexNational')::boolean, false),
    entry ->> 'otName',
    entry ->> 'otId',
    entry ->> 'nickname',
    entry ->> 'notes',
    coalesce((entry ->> 'countsForLivingDex')::boolean, true),
    coalesce((entry ->> 'reachedHome')::boolean, false),
    b.id,
    case when b.id is null then null else (entry ->> 'slot')::smallint end,
    coalesce((entry ->> 'createdAt')::timestamptz, now())
  from jsonb_array_elements(coalesce(backup -> 'pokemon', '[]'::jsonb)) with ordinality as rows (entry, ordinality)
  left join public.storages st on st.user_id = uid and (
    case
      when entry ->> 'storage' = 'save' then st.save_id = (save_ids ->> (entry ->> 'save'))::uuid
      else st.save_id is null and st.kind::text = entry ->> 'storage'
    end
  )
  left join public.boxes b on b.storage_id = st.id and b.default_number = (entry ->> 'box')::smallint
  order by ordinality;
  get diagnostics imported_pokemon = row_count;

  if backup -> 'livingDex' is not null and jsonb_typeof(backup -> 'livingDex') = 'object' then
    update public.living_dex_settings
    set
      normal_kinds = coalesce(
        (select array_agg(value::public.form_kind) from jsonb_array_elements_text(backup -> 'livingDex' -> 'normalKinds')),
        normal_kinds
      ),
      shiny_kinds = coalesce(
        (select array_agg(value::public.form_kind) from jsonb_array_elements_text(backup -> 'livingDex' -> 'shinyKinds')),
        shiny_kinds
      )
    where user_id = uid;
  end if;

  return jsonb_build_object('saves', imported_saves, 'pokemon', imported_pokemon);
exception
  when raise_exception or not_null_violation or foreign_key_violation or unique_violation or check_violation
    or invalid_text_representation or numeric_value_out_of_range then
    raise exception 'Invalid backup: %', sqlerrm using errcode = '22023', hint = 'backup_invalid';
end;
$$;

create function public.import_box_layout(target_storage_id uuid, listed_boxes jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.boxes set position = position + 10000 where storage_id = target_storage_id;

  with listed as (
    select (entry ->> 'number')::smallint as number, entry ->> 'name' as name, ordinality - 1 as position
    from jsonb_array_elements(coalesce(listed_boxes, '[]'::jsonb)) with ordinality as listed (entry, ordinality)
  ),
  ranked as (
    select
      b.id,
      l.number is not null as is_listed,
      l.name,
      coalesce(
        l.position,
        (select count(*) from listed) + row_number() over (partition by l.number is null order by b.position) - 1
      ) as position
    from public.boxes b
    left join listed l on l.number = b.default_number
    where b.storage_id = target_storage_id
  )
  update public.boxes b
  set position = r.position, name = case when r.is_listed then nullif(trim(r.name), '') else b.name end
  from ranked r
  where b.id = r.id;

  update public.storages set layout_version = layout_version + 1 where id = target_storage_id;
end;
$$;

revoke execute on function public.import_box_layout(uuid, jsonb) from public, anon, authenticated;
