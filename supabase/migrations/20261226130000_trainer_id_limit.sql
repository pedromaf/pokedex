create function public.trainer_id_fits(target_game_id smallint, trainer_id text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select case
    when trainer_id is null then true
    when trainer_id !~ '^[0-9]{1,6}$' then false
    when coalesce(
      (select vg.generation_id <= 6
       from public.games g
       join public.version_groups vg on vg.id = g.version_group_id
       where g.id = target_game_id),
      false
    ) then length(trainer_id) <= 5 and trainer_id::integer <= 65535
    else true
  end
$$;

create function public.saves_trainer_id_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.trainer_id_fits(new.game_id, new.trainer_id) then
    raise exception 'The trainer ID does not fit this game'
      using errcode = 'check_violation', hint = 'trainer_id_out_of_range';
  end if;
  return new;
end;
$$;

create trigger saves_trainer_id_limit
before insert or update of trainer_id, game_id on public.saves
for each row execute function public.saves_trainer_id_limit();

create function public.owned_pokemon_ot_id_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.trainer_id_fits(new.origin_game_id, new.ot_id) then
    raise exception 'The OT ID does not fit the origin game'
      using errcode = 'check_violation', hint = 'trainer_id_out_of_range';
  end if;
  return new;
end;
$$;

create trigger owned_pokemon_ot_id_limit
before insert or update of ot_id, origin_game_id on public.owned_pokemon
for each row execute function public.owned_pokemon_ot_id_limit();
