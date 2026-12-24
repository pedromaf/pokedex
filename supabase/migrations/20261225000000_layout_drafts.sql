create table public.layout_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  storage_id uuid not null,
  name text not null check (char_length(name) between 1 and 40),
  base_layout_version bigint not null,
  box_order uuid[] not null,
  placements jsonb not null default '[]' check (jsonb_typeof(placements) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (storage_id, user_id) references public.storages (id, user_id) on delete cascade
);

create index layout_drafts_user_id_idx on public.layout_drafts (user_id);
create index layout_drafts_storage_id_idx on public.layout_drafts (storage_id);

create trigger layout_drafts_set_updated_at
before update on public.layout_drafts
for each row execute function public.set_updated_at();

alter table public.layout_drafts enable row level security;

create policy "Users read their drafts" on public.layout_drafts
for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create their drafts" on public.layout_drafts
for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update their drafts" on public.layout_drafts
for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users delete their drafts" on public.layout_drafts
for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.layout_drafts from anon, authenticated;
grant select, delete on public.layout_drafts to authenticated;
grant update (name, box_order, placements) on public.layout_drafts to authenticated;

create function public.create_layout_draft(target_storage_id uuid, draft_name text)
returns public.layout_drafts
language plpgsql
set search_path = ''
as $$
declare
  storage_row public.storages;
  created public.layout_drafts;
begin
  select * into storage_row from public.storages s where s.id = target_storage_id;
  if not found then
    raise exception 'Storage % not found', target_storage_id using errcode = 'P0002';
  end if;

  insert into public.layout_drafts (user_id, storage_id, name, base_layout_version, box_order, placements)
  values (
    storage_row.user_id,
    storage_row.id,
    draft_name,
    storage_row.layout_version,
    (select array_agg(b.id order by b.position) from public.boxes b where b.storage_id = storage_row.id),
    coalesce(
      (
        select jsonb_agg(jsonb_build_object('id', p.id, 'box', p.box_id, 'slot', p.slot_index) order by b.position, p.slot_index)
        from public.owned_pokemon p
        join public.boxes b on b.id = p.box_id
        where b.storage_id = storage_row.id
      ),
      '[]'
    )
  )
  returning * into created;

  return created;
end;
$$;

revoke execute on function public.create_layout_draft(uuid, text) from public, anon;
grant execute on function public.create_layout_draft(uuid, text) to authenticated;

grant insert on public.layout_drafts to authenticated;

create function public.apply_layout_draft(draft_id uuid, force boolean default false)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  draft public.layout_drafts;
  current_version bigint;
  box_slots smallint;
  displaced uuid[];
  pokemon_id uuid;
  free_box uuid;
  free_slot smallint;
begin
  select * into draft
  from public.layout_drafts d
  where d.id = draft_id and d.user_id = (select auth.uid());
  if not found then
    raise exception 'Draft % not found', draft_id using errcode = 'P0002';
  end if;

  select s.layout_version, s.slots_per_box into current_version, box_slots
  from public.storages s
  where s.id = draft.storage_id
  for update;

  if current_version <> draft.base_layout_version and not force then
    return 'conflict';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(draft.placements) entry
    where not exists (
      select 1 from public.boxes b where b.id = (entry ->> 'box')::uuid and b.storage_id = draft.storage_id
    )
    or (entry ->> 'slot')::smallint not between 0 and box_slots - 1
  ) then
    raise exception 'Draft places Pokémon outside its storage' using errcode = '22023', hint = 'draft_invalid';
  end if;

  perform public.set_box_order(draft.storage_id, draft.box_order);

  set constraints public.owned_pokemon_slot_unique deferred;

  update public.owned_pokemon p
  set box_id = planned.box_id, slot_index = planned.slot_index
  from (
    select (entry ->> 'id')::uuid as id, (entry ->> 'box')::uuid as box_id, (entry ->> 'slot')::smallint as slot_index
    from jsonb_array_elements(draft.placements) entry
  ) planned, public.boxes current_box
  where p.id = planned.id
    and current_box.id = p.box_id
    and current_box.storage_id = draft.storage_id
    and (p.box_id, p.slot_index) is distinct from (planned.box_id, planned.slot_index);

  select array_agg(p.id order by b.position, p.slot_index, p.created_at) into displaced
  from public.owned_pokemon p
  join public.boxes b on b.id = p.box_id
  where b.storage_id = draft.storage_id
    and not exists (
      select 1 from jsonb_array_elements(draft.placements) entry where (entry ->> 'id')::uuid = p.id
    )
    and exists (
      select 1
      from public.owned_pokemon other
      where other.id <> p.id and other.box_id = p.box_id and other.slot_index = p.slot_index
    );

  foreach pokemon_id in array coalesce(displaced, '{}') loop
    free_box = null;
    free_slot = null;
    select b.id, slot::smallint into free_box, free_slot
    from public.boxes b
    cross join generate_series(0, box_slots - 1) slot
    where b.storage_id = draft.storage_id
      and not exists (select 1 from public.owned_pokemon p where p.box_id = b.id and p.slot_index = slot)
    order by b.position, slot
    limit 1;

    update public.owned_pokemon set box_id = free_box, slot_index = free_slot where id = pokemon_id;
  end loop;

  begin
    set constraints public.owned_pokemon_slot_unique immediate;
  exception
    when unique_violation then
      raise exception 'Draft puts two Pokémon in one slot' using errcode = 'P0001', hint = 'draft_invalid';
  end;

  delete from public.layout_drafts d where d.id = draft.id;

  return 'applied';
end;
$$;

revoke execute on function public.apply_layout_draft(uuid, boolean) from public, anon;
grant execute on function public.apply_layout_draft(uuid, boolean) to authenticated;
