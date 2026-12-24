update public.boxes set name = left(name, 16) where char_length(name) > 16;

alter table public.boxes add constraint boxes_name_length check (char_length(name) <= 16);

alter table public.boxes add column default_number smallint;

update public.boxes set default_number = position + 1;

alter table public.boxes alter column default_number set not null;

create function public.boxes_set_default_number()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.default_number = coalesce(new.default_number, new.position + 1);
  return new;
end;
$$;

revoke execute on function public.boxes_set_default_number() from public, anon, authenticated;

create trigger boxes_set_default_number
before insert on public.boxes
for each row execute function public.boxes_set_default_number();

create function public.set_box_order(target_storage_id uuid, box_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  owned_count integer;
begin
  perform 1
  from public.storages s
  where s.id = target_storage_id and s.user_id = (select auth.uid())
  for update;
  if not found then
    raise exception 'Storage % not found', target_storage_id using errcode = 'P0002';
  end if;

  select count(*) into owned_count from public.boxes b where b.storage_id = target_storage_id;

  if cardinality(box_ids) <> owned_count
    or (select count(distinct requested.id) from unnest(box_ids) as requested (id)) <> owned_count
    or exists (
      select 1
      from unnest(box_ids) as requested (id)
      where not exists (select 1 from public.boxes b where b.id = requested.id and b.storage_id = target_storage_id)
    ) then
    raise exception 'Box order must list every box of the storage once' using errcode = '22023', hint = 'invalid_box_order';
  end if;

  update public.boxes b
  set position = b.position + 10000
  where b.storage_id = target_storage_id;

  update public.boxes b
  set position = ordered.ordinality - 1
  from unnest(box_ids) with ordinality ordered (id, ordinality)
  where b.id = ordered.id;

  update public.storages s set layout_version = s.layout_version + 1 where s.id = target_storage_id;
end;
$$;

revoke execute on function public.set_box_order(uuid, uuid[]) from public, anon;
grant execute on function public.set_box_order(uuid, uuid[]) to authenticated;
