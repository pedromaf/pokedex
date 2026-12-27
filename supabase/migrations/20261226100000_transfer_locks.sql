create or replace function public.transfer_lock_check(first_box uuid, second_box uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  locked_user uuid;
begin
  if coalesce(current_setting('pokedex.transfer_commit', true), '') = 'on' then
    return;
  end if;
  if first_box is null and second_box is null then
    return;
  end if;

  perform 1
  from public.storages s
  where s.id in (select b.storage_id from public.boxes b where b.id in (first_box, second_box))
  order by s.id
  for key share;

  select s.user_id into locked_user
  from public.boxes b
  join public.storages s on s.id = b.storage_id
  join public.transfer_sessions t on t.user_id = s.user_id and (t.storage_id = s.id or t.save_id = s.save_id)
  where b.id in (first_box, second_box)
  limit 1;

  if locked_user is not null and exists (select 1 from auth.users u where u.id = locked_user) then
    raise exception 'These boxes are connected to a save' using errcode = 'P0001', hint = 'session_locked';
  end if;
end;
$$;

revoke execute on function public.transfer_lock_check(uuid, uuid) from public, anon, authenticated;

create or replace function public.owned_pokemon_transfer_lock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public.transfer_lock_check(null, new.box_id);
    return new;
  end if;
  if tg_op = 'DELETE' then
    perform public.transfer_lock_check(old.box_id, null);
    return old;
  end if;
  perform public.transfer_lock_check(old.box_id, new.box_id);
  return new;
end;
$$;

create trigger owned_pokemon_transfer_lock
before insert or update or delete on public.owned_pokemon
for each row execute function public.owned_pokemon_transfer_lock();

create or replace function public.boxes_transfer_lock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.transfer_lock_check(old.id, null);
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger boxes_transfer_lock
before update or delete on public.boxes
for each row execute function public.boxes_transfer_lock();

create or replace function public.saves_transfer_lock()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.transfer_sessions t where t.save_id = old.id)
    and exists (select 1 from auth.users u where u.id = old.user_id) then
    raise exception 'This save is connected' using errcode = 'P0001', hint = 'session_locked';
  end if;
  return old;
end;
$$;

create trigger saves_transfer_lock
before delete on public.saves
for each row execute function public.saves_transfer_lock();

create or replace function public.start_transfer_session(target_save_id uuid, target_kind storage_kind)
 RETURNS transfer_sessions
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  uid uuid = (select auth.uid());
  game_platform text;
  account_storage_id uuid;
  created public.transfer_sessions;
begin
  if exists (select 1 from public.transfer_sessions where user_id = uid) then
    raise exception 'A transfer session is already open' using errcode = 'P0001', hint = 'session_active';
  end if;

  select g.platform::text into game_platform
  from public.saves s
  join public.games g on g.id = s.game_id
  where s.id = target_save_id and s.user_id = uid;
  if not found then
    raise exception 'Save % not found', target_save_id using errcode = 'P0002';
  end if;

  if target_kind not in ('home', 'bank')
    or (target_kind = 'home') <> (game_platform in ('switch', 'mobile')) then
    raise exception 'This game does not connect to that storage' using errcode = 'P0001', hint = 'wrong_connection';
  end if;

  select id into account_storage_id from public.storages where user_id = uid and kind = target_kind;

  perform 1
  from public.storages s
  where s.user_id = uid and (s.id = account_storage_id or s.save_id = target_save_id)
  order by s.id
  for update;

  if exists (select 1 from public.transfer_sessions where user_id = uid) then
    raise exception 'A transfer session is already open' using errcode = 'P0001', hint = 'session_active';
  end if;

  insert into public.transfer_sessions (user_id, save_id, storage_id)
  values (uid, target_save_id, account_storage_id)
  on conflict do nothing
  returning * into created;
  if created.user_id is null then
    raise exception 'A transfer session is already open' using errcode = 'P0001', hint = 'session_active';
  end if;
  return created;
end;
$$;

create or replace function public.commit_transfer_session(expected_revision integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
declare
  uid uuid = (select auth.uid());
  session public.transfer_sessions;
  move_count integer;
  matched integer;
begin
  select * into session from public.transfer_sessions where user_id = uid for update;
  if not found then
    raise exception 'No transfer session is open' using errcode = 'P0002', hint = 'no_session';
  end if;
  if session.revision <> expected_revision then
    raise exception 'The transfer session changed elsewhere' using errcode = 'P0001', hint = 'session_stale';
  end if;

  drop table if exists pg_temp.session_moves;
  create temporary table session_moves on commit drop as
  select
    (entry ->> 'id')::uuid as id,
    (entry -> 'from' ->> 'box')::uuid as from_box,
    (entry -> 'from' ->> 'slot')::smallint as from_slot,
    (entry -> 'to' ->> 'box')::uuid as to_box,
    (entry -> 'to' ->> 'slot')::smallint as to_slot
  from jsonb_array_elements(session.moves) entry;

  drop table if exists pg_temp.session_boxes;
  create temporary table session_boxes on commit drop as
  select b.id
  from public.boxes b
  join public.storages s on s.id = b.storage_id
  where s.user_id = uid and (s.id = session.storage_id or s.save_id = session.save_id);

  if exists (
    select 1 from session_moves m
    where m.id is null or m.to_box is null or m.to_slot is null or m.from_box is null or m.from_slot is null
      or m.to_box not in (select id from session_boxes) or m.from_box not in (select id from session_boxes)
  ) or exists (
    select 1 from public.boxes b
    where b.id::text in (select jsonb_object_keys(session.renames))
      and b.id not in (select id from session_boxes)
  ) then
    raise exception 'The session moves Pokémon outside its storages' using errcode = '22023', hint = 'session_invalid';
  end if;

  select count(*) into move_count from session_moves;

  perform 1 from public.owned_pokemon p where p.id in (select id from session_moves) for update;

  select count(*) into matched
  from session_moves m
  join public.owned_pokemon p on p.id = m.id
  where p.user_id = uid and p.box_id = m.from_box and p.slot_index = m.from_slot;

  if matched <> move_count or exists (
    select 1
    from session_moves m
    join public.owned_pokemon p on p.box_id = m.to_box and p.slot_index = m.to_slot
    where p.id not in (select id from session_moves)
  ) then
    raise exception 'The boxes changed since the session started' using errcode = 'P0001', hint = 'session_conflict';
  end if;

  perform set_config('pokedex.transfer_commit', 'on', true);

  update public.boxes b
  set name = nullif(btrim(r.value #>> '{}'), '')
  from jsonb_each(session.renames) r
  where b.id = r.key::uuid;

  set constraints public.owned_pokemon_slot_unique deferred;

  update public.owned_pokemon p
  set box_id = m.to_box, slot_index = m.to_slot
  from session_moves m
  where p.id = m.id;

  begin
    set constraints public.owned_pokemon_slot_unique immediate;
  exception
    when unique_violation then
      raise exception 'The session puts two Pokémon in one slot' using errcode = 'P0001', hint = 'session_conflict';
  end;

  perform set_config('pokedex.transfer_commit', 'off', true);

  delete from public.transfer_sessions where user_id = uid;
end;
$$;

create or replace function public.import_backup(backup jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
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

  delete from public.transfer_sessions where user_id = uid;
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
    insert into public.saves (user_id, game_id, trainer_name, trainer_id, created_at)
    values (
      uid,
      (select id from public.games where slug = save_entry ->> 'game'),
      coalesce(nullif(left(trim(save_entry ->> 'trainerName'), 12), ''), 'Trainer'),
      coalesce(nullif(left(regexp_replace(coalesce(save_entry ->> 'trainerId', ''), '[^0-9]', '', 'g'), 6), ''), '0'),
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

    insert into public.save_form_progress (save_id, user_id, form_id, status, shiny_status)
    select new_save_id, uid, form_id, status, shiny_status
    from (
      select
        (entry ->> 'form')::integer as form_id,
        (entry ->> 'status')::public.dex_status as status,
        coalesce(
          (entry ->> 'shinyStatus')::public.dex_status,
          case when (entry ->> 'shinyCaught')::boolean then 'caught'::public.dex_status end
        ) as shiny_status
      from jsonb_array_elements(coalesce(save_entry -> 'progress', '[]'::jsonb)) as rows (entry)
    ) as progress_rows
    where status is not null or shiny_status is not null;

    insert into public.save_mega_progress (save_id, user_id, form_id, status, shiny_status)
    select new_save_id, uid, form_id, status, shiny_status
    from (
      select
        (entry ->> 'form')::integer as form_id,
        (entry ->> 'status')::public.dex_status as status,
        (entry ->> 'shinyStatus')::public.dex_status as shiny_status
      from jsonb_array_elements(coalesce(save_entry -> 'megaProgress', '[]'::jsonb)) as rows (entry)
    ) as progress_rows
    where status is not null or shiny_status is not null;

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
