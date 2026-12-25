create or replace function public.delete_save_pokemon()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from auth.users u where u.id = old.user_id) then
    return old;
  end if;
  delete from public.owned_pokemon o
  using public.boxes b, public.storages s
  where o.box_id = b.id and b.storage_id = s.id and s.save_id = old.id;
  return old;
end;
$$;

revoke execute on function public.delete_save_pokemon() from public, anon, authenticated;
