create index owned_pokemon_user_ot_id_idx on public.owned_pokemon (user_id, ot_id);

create function public.trainer_id_other_name(target_user uuid, target_id text, target_name text)
returns text
language sql
stable
set search_path = ''
as $$
  select known.name
  from (
    select trim(s.trainer_name) as name
    from public.saves s
    where s.user_id = target_user and s.trainer_id = target_id
    union all
    select trim(p.ot_name)
    from public.owned_pokemon p
    where p.user_id = target_user and p.ot_id = target_id and p.ot_name is not null
  ) known
  where known.name <> trim(target_name)
  limit 1
$$;

create function public.saves_trainer_id_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  owner text := public.trainer_id_other_name(new.user_id, new.trainer_id, new.trainer_name);
begin
  if owner is not null then
    raise exception 'The trainer ID % already belongs to %', new.trainer_id, owner
      using errcode = 'check_violation', hint = 'trainer_id_taken';
  end if;
  return null;
end;
$$;

create trigger saves_trainer_id_owner
after insert or update of trainer_name, trainer_id on public.saves
for each row execute function public.saves_trainer_id_owner();

create function public.owned_pokemon_ot_id_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  owner text;
begin
  if new.ot_id is null or new.ot_name is null then
    return null;
  end if;
  owner := public.trainer_id_other_name(new.user_id, new.ot_id, new.ot_name);
  if owner is not null then
    raise exception 'The OT ID % already belongs to %', new.ot_id, owner
      using errcode = 'check_violation', hint = 'trainer_id_taken';
  end if;
  return null;
end;
$$;

create trigger owned_pokemon_ot_id_owner
after insert or update of ot_name, ot_id on public.owned_pokemon
for each row execute function public.owned_pokemon_ot_id_owner();
