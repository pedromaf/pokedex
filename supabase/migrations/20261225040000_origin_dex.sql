alter table public.version_groups add column short_name text;
alter table public.pokedexes add column short_name text;

update public.version_groups v
set short_name = s.short_name
from (values
  ('red-blue', 'RB'), ('yellow', 'Y'), ('gold-silver', 'GS'), ('crystal', 'C'), ('ruby-sapphire', 'RS'),
  ('emerald', 'E'), ('firered-leafgreen', 'FRLG'), ('diamond-pearl', 'DP'), ('platinum', 'Pt'),
  ('heartgold-soulsilver', 'HGSS'), ('black-white', 'BW'), ('colosseum', 'Colo'), ('xd', 'XD'),
  ('black-2-white-2', 'B2W2'), ('x-y', 'XY'), ('omega-ruby-alpha-sapphire', 'ORAS'), ('sun-moon', 'SM'),
  ('ultra-sun-ultra-moon', 'USUM'), ('lets-go-pikachu-lets-go-eevee', 'LGPE'), ('sword-shield', 'SwSh'),
  ('the-isle-of-armor', 'IoA'), ('the-crown-tundra', 'CT'), ('brilliant-diamond-shining-pearl', 'BDSP'),
  ('legends-arceus', 'PLA'), ('scarlet-violet', 'SV'), ('the-teal-mask', 'TM'), ('the-indigo-disk', 'ID'),
  ('red-green-japan', 'RG'), ('blue-japan', 'B'), ('legends-za', 'ZA'), ('mega-dimension', 'MD'),
  ('champions', 'CH'), ('pokemon-go', 'GO')
) as s (slug, short_name)
where v.slug = s.slug;

update public.pokedexes p
set short_name = s.short_name
from (values
  ('letsgo-kanto', 'KA'), ('galar', 'GA'), ('isle-of-armor', 'IoA'), ('crown-tundra', 'CT'),
  ('original-sinnoh', 'SI'), ('bdsp-national', 'NAT'), ('hisui', 'HI'), ('paldea', 'PA'), ('kitakami', 'KI'),
  ('blueberry', 'BB'), ('lumiose-city', 'LU'), ('hyperspace', 'HS')
) as s (slug, short_name)
where p.slug = s.slug;

alter table public.owned_pokemon add column origin_pokedex_id smallint references public.pokedexes (id);

grant update (origin_pokedex_id) on public.owned_pokemon to authenticated;

create function public.owned_pokemon_origin_dex_check()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.origin_pokedex_id is not null and not exists (
    select 1
    from public.games g
    join public.pokedexes d on d.version_group_id = g.version_group_id
    join public.forms f on f.id = new.form_id
    join public.pokedex_entries e on e.pokedex_id = d.id and e.species_id = f.species_id
    where g.id = new.origin_game_id and d.id = new.origin_pokedex_id
  ) then
    raise exception 'The origin dex must belong to the origin game and list the species'
      using errcode = 'P0001', hint = 'origin_dex_mismatch';
  end if;
  return new;
end;
$$;

create trigger owned_pokemon_origin_dex_check
before insert or update of origin_game_id, origin_pokedex_id, form_id on public.owned_pokemon
for each row execute function public.owned_pokemon_origin_dex_check();

create or replace function public.export_backup()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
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
          'game', g.slug,
          'name', s.name,
          'trainerName', s.trainer_name,
          'trainerId', s.trainer_id,
          'notes', s.notes,
          'createdAt', s.created_at,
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
      where st.user_id = (select auth.uid())
    ), '[]'::jsonb),
    'pokemon', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'form', o.form_id,
          'gender', o.gender,
          'isShiny', o.is_shiny,
          'ball', ball.slug,
          'origin', origin.slug,
          'originDex', origin_dex.slug,
          'otName', o.ot_name,
          'otId', o.ot_id,
          'nickname', o.nickname,
          'notes', o.notes,
          'countsForLivingDex', o.counts_for_living_dex,
          'reachedHome', o.reached_home,
          'storage', st.kind,
          'box', b.default_number,
          'slot', o.slot_index,
          'createdAt', o.created_at
        )
        order by st.kind nulls last, b.position nulls last, o.slot_index nulls last, o.created_at, o.id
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

revoke execute on function public.export_backup() from public, anon;
grant execute on function public.export_backup() to authenticated;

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
    where user_id = uid and kind = (storage_entry ->> 'kind')::public.storage_kind
    for update;
    if not found then
      raise exception 'Unknown storage %', storage_entry ->> 'kind' using errcode = '22023', hint = 'backup_invalid';
    end if;

    update public.boxes set position = position + 10000 where storage_id = storage_row.id;

    with listed as (
      select (entry ->> 'number')::smallint as number, entry ->> 'name' as name, ordinality - 1 as position
      from jsonb_array_elements(coalesce(storage_entry -> 'boxes', '[]'::jsonb)) with ordinality as listed (entry, ordinality)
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
      where b.storage_id = storage_row.id
    )
    update public.boxes b
    set position = r.position, name = case when r.is_listed then nullif(trim(r.name), '') else b.name end
    from ranked r
    where b.id = r.id;

    update public.storages set layout_version = layout_version + 1 where id = storage_row.id;
  end loop;

  insert into public.owned_pokemon (
    user_id, form_id, gender, is_shiny, ball_id, origin_game_id, origin_pokedex_id, ot_name, ot_id, nickname, notes,
    counts_for_living_dex, reached_home, box_id, slot_index, created_at
  )
  select
    uid,
    (entry ->> 'form')::integer,
    (entry ->> 'gender')::public.form_gender,
    coalesce((entry ->> 'isShiny')::boolean, false),
    (select id from public.balls where slug = entry ->> 'ball'),
    (select id from public.games where slug = entry ->> 'origin'),
    (
      select d.id
      from public.pokedexes d
      join public.games g on g.version_group_id = d.version_group_id
      where d.slug = entry ->> 'originDex' and g.slug = entry ->> 'origin'
    ),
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
  left join public.storages st on st.user_id = uid and st.kind::text = entry ->> 'storage'
  left join public.boxes b on b.storage_id = st.id and b.default_number = (entry ->> 'box')::smallint
  order by ordinality;
  get diagnostics imported_pokemon = row_count;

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
  when not_null_violation or foreign_key_violation or unique_violation or check_violation
    or invalid_text_representation or numeric_value_out_of_range then
    raise exception 'Invalid backup: %', sqlerrm using errcode = '22023', hint = 'backup_invalid';
end;
$$;

revoke execute on function public.import_backup(jsonb) from public, anon;
grant execute on function public.import_backup(jsonb) to authenticated;
