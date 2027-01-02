create function public.saves_rename_trainer()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.trainer_name is not distinct from old.trainer_name and new.trainer_id is not distinct from old.trainer_id then
    return null;
  end if;

  update public.owned_pokemon p
  set ot_name = new.trainer_name, ot_id = new.trainer_id
  from public.boxes b
  join public.storages s on s.id = b.storage_id
  where p.box_id = b.id
    and s.save_id = new.id
    and p.ot_name is not distinct from old.trainer_name
    and p.ot_id is not distinct from old.trainer_id;

  return null;
end;
$$;

create trigger saves_rename_trainer
after update of trainer_name, trainer_id on public.saves
for each row execute function public.saves_rename_trainer();
