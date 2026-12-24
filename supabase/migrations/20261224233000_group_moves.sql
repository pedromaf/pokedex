create function public.move_pokemon_group(target_box_id uuid, placements jsonb)
returns void
language plpgsql
set search_path = ''
as $$
declare
  expected integer;
  moved integer;
begin
  if jsonb_typeof(placements) is distinct from 'array' or jsonb_array_length(placements) = 0 then
    raise exception 'Placements must be a non-empty array' using errcode = '22023';
  end if;
  expected = jsonb_array_length(placements);

  set constraints public.owned_pokemon_slot_unique deferred;

  update public.owned_pokemon p
  set box_id = target_box_id, slot_index = (entry ->> 'slot')::smallint
  from jsonb_array_elements(placements) entry
  where p.id = (entry ->> 'id')::uuid;

  get diagnostics moved = row_count;
  if moved <> expected then
    raise exception 'Some Pokémon were not found' using errcode = 'P0002';
  end if;

  begin
    set constraints public.owned_pokemon_slot_unique immediate;
  exception
    when unique_violation then
      raise exception 'A target slot is occupied' using errcode = 'P0001', hint = 'slot_occupied';
  end;
end;
$$;

revoke execute on function public.move_pokemon_group(uuid, jsonb) from public, anon;
grant execute on function public.move_pokemon_group(uuid, jsonb) to authenticated;
