create function public.save_form_progress_spread()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target_user uuid := coalesce(new.user_id, old.user_id);
  target_save uuid := coalesce(new.save_id, old.save_id);
  target_dex smallint := coalesce(new.pokedex_id, old.pokedex_id);
  target_form integer := coalesce(new.form_id, old.form_id);
  old_status public.dex_status := case when tg_op = 'INSERT' then null else old.status end;
  old_shiny public.dex_status := case when tg_op = 'INSERT' then null else old.shiny_status end;
  new_status public.dex_status := case when tg_op = 'DELETE' then null else new.status end;
  new_shiny public.dex_status := case when tg_op = 'DELETE' then null else new.shiny_status end;
  status_changed boolean;
  shiny_changed boolean;
begin
  if coalesce(current_setting('pokedex.spreading_progress', true), '') = 'on' then
    return null;
  end if;

  if not coalesce(
    (select l.save_dex_every_dex from public.living_dex_settings l where l.user_id = target_user),
    false
  ) then
    return null;
  end if;

  status_changed := old_status is distinct from new_status;
  shiny_changed := old_shiny is distinct from new_shiny;
  if not status_changed and not shiny_changed then
    return null;
  end if;

  perform set_config('pokedex.spreading_progress', 'on', true);

  delete from public.save_form_progress p
  where p.save_id = target_save
    and p.form_id = target_form
    and p.pokedex_id <> target_dex
    and (case when status_changed then new_status else p.status end) is null
    and (case when shiny_changed then new_shiny else p.shiny_status end) is null;

  update public.save_form_progress p
  set status = case when status_changed then new_status else p.status end,
      shiny_status = case when shiny_changed then new_shiny else p.shiny_status end
  where p.save_id = target_save
    and p.form_id = target_form
    and p.pokedex_id <> target_dex;

  if (status_changed and new_status is not null) or (shiny_changed and new_shiny is not null) then
    insert into public.save_form_progress (save_id, user_id, pokedex_id, form_id, status, shiny_status)
    select target_save, target_user, d.id, target_form,
      case when status_changed then new_status end,
      case when shiny_changed then new_shiny end
    from public.saves sv
    join public.games g on g.id = sv.game_id
    join public.pokedexes d on d.version_group_id = g.version_group_id
    join public.pokedex_entry_forms ef on ef.pokedex_id = d.id and ef.form_id = target_form
    where sv.id = target_save
      and d.id <> target_dex
      and not exists (
        select 1 from public.save_form_progress p
        where p.save_id = target_save and p.pokedex_id = d.id and p.form_id = target_form
      );
  end if;

  perform set_config('pokedex.spreading_progress', 'off', true);
  return null;
end;
$$;

create trigger save_form_progress_spread
after insert or update of status, shiny_status or delete on public.save_form_progress
for each row execute function public.save_form_progress_spread();

create function public.living_dex_settings_merge_save_dexes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not new.save_dex_every_dex or old.save_dex_every_dex then
    return null;
  end if;

  perform set_config('pokedex.spreading_progress', 'on', true);

  with best as (
    select p.save_id, p.form_id, max(p.status) as status, max(p.shiny_status) as shiny_status
    from public.save_form_progress p
    where p.user_id = new.user_id
    group by p.save_id, p.form_id
  )
  insert into public.save_form_progress (save_id, user_id, pokedex_id, form_id, status, shiny_status)
  select b.save_id, new.user_id, d.id, b.form_id, b.status, b.shiny_status
  from best b
  join public.saves sv on sv.id = b.save_id
  join public.games g on g.id = sv.game_id
  join public.pokedexes d on d.version_group_id = g.version_group_id
  join public.pokedex_entry_forms ef on ef.pokedex_id = d.id and ef.form_id = b.form_id
  on conflict (save_id, pokedex_id, form_id) do update
  set status = excluded.status, shiny_status = excluded.shiny_status
  where public.save_form_progress.status is distinct from excluded.status
    or public.save_form_progress.shiny_status is distinct from excluded.shiny_status;

  perform set_config('pokedex.spreading_progress', 'off', true);
  return null;
end;
$$;

create trigger living_dex_settings_merge_save_dexes
after update of save_dex_every_dex on public.living_dex_settings
for each row execute function public.living_dex_settings_merge_save_dexes();
