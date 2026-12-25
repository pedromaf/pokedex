create function public.saves_limit_per_game()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text || ':' || new.game_id::text, 0));
  if (
    select count(*)
    from public.saves s
    where s.user_id = new.user_id and s.game_id = new.game_id and s.id <> new.id
  ) >= 5 then
    raise exception 'A game holds at most 5 saves' using errcode = 'P0001', hint = 'save_limit';
  end if;
  return new;
end;
$$;

create trigger saves_limit_per_game
before insert or update of game_id on public.saves
for each row execute function public.saves_limit_per_game();
