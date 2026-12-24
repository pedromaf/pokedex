create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.storages (user_id, kind, box_count, slots_per_box)
  values (new.id, 'home', 300, 30), (new.id, 'bank', 100, 30);

  insert into public.boxes (user_id, storage_id, position)
  select new.id, s.id, p
  from public.storages s
  cross join lateral generate_series(0, s.box_count - 1) p
  where s.user_id = new.id;

  insert into public.living_dex_settings (user_id) values (new.id);

  return new;
end;
$$;

update public.storages set box_count = 300 where kind = 'home' and box_count < 300;

insert into public.boxes (user_id, storage_id, position)
select s.user_id, s.id, p
from public.storages s
cross join lateral generate_series(0, s.box_count - 1) p
where s.kind = 'home'
on conflict (storage_id, position) do nothing;
