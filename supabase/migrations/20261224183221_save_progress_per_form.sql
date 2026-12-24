drop table public.save_form_progress;

drop function public.save_form_progress_matches_game();

create table public.save_form_progress (
  save_id uuid not null,
  user_id uuid not null default auth.uid(),
  form_id integer not null references public.forms (id),
  status public.dex_status not null,
  shiny_caught boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (save_id, form_id),
  foreign key (save_id, user_id) references public.saves (id, user_id) on delete cascade,
  check (not shiny_caught or status = 'caught')
);

create index save_form_progress_user_id_idx on public.save_form_progress (user_id);

create trigger save_form_progress_set_updated_at
before update on public.save_form_progress
for each row execute function public.set_updated_at();

create function public.save_form_progress_matches_game()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.saves s
    join public.games g on g.id = s.game_id
    join public.pokedexes p on p.version_group_id = g.version_group_id
    join public.pokedex_entry_forms ef on ef.pokedex_id = p.id
    where s.id = new.save_id and ef.form_id = new.form_id
  ) then
    raise exception 'Form % is not in any dex of the game of save %', new.form_id, new.save_id
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger save_form_progress_matches_game
before insert or update on public.save_form_progress
for each row execute function public.save_form_progress_matches_game();

alter table public.save_form_progress enable row level security;

create policy "Users read their progress" on public.save_form_progress
for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create their progress" on public.save_form_progress
for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update their progress" on public.save_form_progress
for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users delete their progress" on public.save_form_progress
for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.save_form_progress from anon, authenticated;

grant select, insert, update, delete on public.save_form_progress to authenticated;
