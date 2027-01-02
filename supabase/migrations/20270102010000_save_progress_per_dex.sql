alter table public.save_form_progress add column pokedex_id smallint;

create temporary table expanded_progress as
select p.save_id, p.user_id, d.id as pokedex_id, p.form_id, p.status, p.shiny_status, p.updated_at
from public.save_form_progress p
join public.saves sv on sv.id = p.save_id
join public.games g on g.id = sv.game_id
join public.pokedexes d on d.version_group_id = g.version_group_id
where exists (
  select 1 from public.pokedex_entry_forms ef where ef.pokedex_id = d.id and ef.form_id = p.form_id
);

delete from public.save_form_progress;

alter table public.save_form_progress drop constraint save_form_progress_pkey;
alter table public.save_form_progress alter column pokedex_id set not null;
alter table public.save_form_progress add primary key (save_id, pokedex_id, form_id);
alter table public.save_form_progress
  add constraint save_form_progress_pokedex_id_fkey foreign key (pokedex_id) references public.pokedexes (id);

create or replace function public.save_form_progress_matches_game()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.saves s
    join public.games g on g.id = s.game_id
    join public.pokedexes p on p.version_group_id = g.version_group_id
    join public.pokedex_entry_forms ef on ef.pokedex_id = p.id
    where s.id = new.save_id and p.id = new.pokedex_id and ef.form_id = new.form_id
  ) then
    raise exception 'Form % is not in dex % of the game of save %', new.form_id, new.pokedex_id, new.save_id
      using errcode = '23514';
  end if;
  return new;
end;
$$;

alter table public.save_form_progress disable trigger save_form_progress_set_updated_at;

insert into public.save_form_progress (save_id, user_id, pokedex_id, form_id, status, shiny_status, updated_at)
select save_id, user_id, pokedex_id, form_id, status, shiny_status, updated_at from expanded_progress;

alter table public.save_form_progress enable trigger save_form_progress_set_updated_at;

drop table expanded_progress;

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

drop trigger owned_pokemon_mark_save_dex on public.owned_pokemon;

create trigger owned_pokemon_mark_save_dex
after insert or update of box_id, form_id, is_shiny, origin_pokedex_id on public.owned_pokemon
for each row execute function public.owned_pokemon_mark_save_dex();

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
          'trainerName', s.trainer_name,
          'trainerId', s.trainer_id,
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
                'dex', d.slug,
                'form', p.form_id,
                'status', p.status,
                'shinyStatus', p.shiny_status
              )
              order by d.slug, p.form_id
            )
            from public.save_form_progress p
            join public.pokedexes d on d.id = p.pokedex_id
            where p.save_id = s.id
          ), '[]'::jsonb),
          'megaProgress', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'form', p.form_id,
                'status', p.status,
                'shinyStatus', p.shiny_status
              )
              order by p.form_id
            )
            from public.save_mega_progress p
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
    'homeRegistry', coalesce((
      select jsonb_agg(
        jsonb_build_object('form', r.form_id, 'isShiny', r.is_shiny, 'origin', origin.slug)
        order by r.form_id, r.is_shiny, origin.slug nulls first
      )
      from public.home_registrations r
      left join public.games origin on origin.id = r.origin_game_id
      where r.user_id = (select auth.uid())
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
  delete from public.home_registrations where user_id = uid;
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

    insert into public.save_form_progress (save_id, user_id, pokedex_id, form_id, status, shiny_status)
    select new_save_id, uid, d.id, progress_rows.form_id, status, shiny_status
    from (
      select
        entry ->> 'dex' as dex_slug,
        (entry ->> 'form')::integer as form_id,
        (entry ->> 'status')::public.dex_status as status,
        coalesce(
          (entry ->> 'shinyStatus')::public.dex_status,
          case when (entry ->> 'shinyCaught')::boolean then 'caught'::public.dex_status end
        ) as shiny_status
      from jsonb_array_elements(coalesce(save_entry -> 'progress', '[]'::jsonb)) as rows (entry)
    ) as progress_rows
    join public.games g on g.slug = save_entry ->> 'game'
    join public.pokedexes d on d.version_group_id = g.version_group_id
      and (progress_rows.dex_slug is null or d.slug = progress_rows.dex_slug)
    where (status is not null or shiny_status is not null)
      and exists (
        select 1 from public.pokedex_entry_forms ef where ef.pokedex_id = d.id and ef.form_id = progress_rows.form_id
      )
    on conflict do nothing;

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

  if jsonb_typeof(backup -> 'homeRegistry') = 'array' then
    insert into public.home_registrations (user_id, form_id, is_shiny, origin_game_id)
    select
      uid,
      (entry ->> 'form')::integer,
      coalesce((entry ->> 'isShiny')::boolean, false),
      (select id from public.games where slug = entry ->> 'origin')
    from jsonb_array_elements(backup -> 'homeRegistry') as rows (entry)
    on conflict do nothing;
  else
    insert into public.home_registrations (user_id, form_id, is_shiny, origin_game_id)
    select distinct uid, o.form_id, o.is_shiny, o.origin_game_id
    from public.owned_pokemon o
    where o.user_id = uid and o.reached_home
    on conflict do nothing;
  end if;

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
