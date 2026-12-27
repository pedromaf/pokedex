create function public.trainer_name_limit(target_game_id smallint)
returns integer
language sql
stable
set search_path = ''
as $$
  select case when vg.generation_id <= 5 then 7 else 12 end
  from public.games g
  join public.version_groups vg on vg.id = g.version_group_id
  where g.id = target_game_id
$$;

create function public.saves_trainer_name_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if length(trim(new.trainer_name)) > coalesce(public.trainer_name_limit(new.game_id), 12) then
    raise exception 'The trainer name is too long for this game'
      using errcode = 'check_violation', hint = 'trainer_name_too_long';
  end if;
  return new;
end;
$$;

create trigger saves_trainer_name_limit
before insert or update of trainer_name, game_id on public.saves
for each row execute function public.saves_trainer_name_limit();

create function public.owned_pokemon_ot_name_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.ot_name is not null
    and length(trim(new.ot_name)) > coalesce(public.trainer_name_limit(new.origin_game_id), 12) then
    raise exception 'The OT name is too long for the origin game'
      using errcode = 'check_violation', hint = 'trainer_name_too_long';
  end if;
  return new;
end;
$$;

create trigger owned_pokemon_ot_name_limit
before insert or update of ot_name, origin_game_id on public.owned_pokemon
for each row execute function public.owned_pokemon_ot_name_limit();
