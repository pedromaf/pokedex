create table public.transfer_sessions (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  save_id uuid not null unique references public.saves (id) on delete cascade,
  storage_id uuid not null references public.storages (id) on delete cascade,
  moves jsonb not null default '[]'::jsonb check (jsonb_typeof(moves) = 'array'),
  renames jsonb not null default '{}'::jsonb check (jsonb_typeof(renames) = 'object'),
  revision integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.transfer_sessions enable row level security;

create policy "Users read their own transfer session" on public.transfer_sessions
  for select using (user_id = (select auth.uid()));

create policy "Users delete their own transfer session" on public.transfer_sessions
  for delete using (user_id = (select auth.uid()));

grant select, delete on public.transfer_sessions to authenticated;

create trigger transfer_sessions_set_updated_at
before update on public.transfer_sessions
for each row execute function public.set_updated_at();

create or replace function public.start_transfer_session(target_save_id uuid, target_kind public.storage_kind)
returns public.transfer_sessions
language plpgsql
security definer
set search_path = ''
as $$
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

create or replace function public.update_transfer_session(new_moves jsonb, new_renames jsonb, expected_revision integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid = (select auth.uid());
  next_revision integer;
begin
  if jsonb_typeof(new_moves) is distinct from 'array' or jsonb_typeof(new_renames) is distinct from 'object' then
    raise exception 'Moves must be an array and renames an object' using errcode = '22023';
  end if;

  update public.transfer_sessions
  set moves = new_moves, renames = new_renames, revision = revision + 1
  where user_id = uid and revision = expected_revision
  returning revision into next_revision;

  if next_revision is null then
    if exists (select 1 from public.transfer_sessions where user_id = uid) then
      raise exception 'The transfer session changed elsewhere' using errcode = 'P0001', hint = 'session_stale';
    end if;
    raise exception 'No transfer session is open' using errcode = 'P0002', hint = 'no_session';
  end if;
  return next_revision;
end;
$$;

create or replace function public.cancel_transfer_session()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.transfer_sessions where user_id = (select auth.uid());
$$;

create or replace function public.commit_transfer_session(expected_revision integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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

  delete from public.transfer_sessions where user_id = uid;
end;
$$;

revoke execute on function public.start_transfer_session(uuid, public.storage_kind) from public, anon;
revoke execute on function public.update_transfer_session(jsonb, jsonb, integer) from public, anon;
revoke execute on function public.cancel_transfer_session() from public, anon;
revoke execute on function public.commit_transfer_session(integer) from public, anon;
grant execute on function public.start_transfer_session(uuid, public.storage_kind) to authenticated;
grant execute on function public.update_transfer_session(jsonb, jsonb, integer) to authenticated;
grant execute on function public.cancel_transfer_session() to authenticated;
grant execute on function public.commit_transfer_session(integer) to authenticated;
