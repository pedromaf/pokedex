create type public.storage_kind as enum ('home', 'bank');

create type public.dex_status as enum ('seen', 'caught');

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.saves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  game_id smallint not null references public.games (id),
  name text not null check (length(trim(name)) > 0),
  trainer_name text,
  trainer_id text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create index saves_user_id_idx on public.saves (user_id);

create trigger saves_set_updated_at
before update on public.saves
for each row execute function public.set_updated_at();

create table public.save_form_progress (
  save_id uuid not null,
  user_id uuid not null default auth.uid(),
  pokedex_id smallint not null,
  species_id smallint not null,
  form_id integer not null,
  status public.dex_status not null,
  shiny_caught boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (save_id, pokedex_id, species_id, form_id),
  foreign key (save_id, user_id) references public.saves (id, user_id) on delete cascade,
  foreign key (pokedex_id, species_id, form_id) references public.pokedex_entry_forms (pokedex_id, species_id, form_id),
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
    where s.id = new.save_id and p.id = new.pokedex_id
  ) then
    raise exception 'Pokedex % does not belong to the game of save %', new.pokedex_id, new.save_id
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger save_form_progress_matches_game
before insert or update on public.save_form_progress
for each row execute function public.save_form_progress_matches_game();

create table public.storages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind public.storage_kind not null,
  box_count smallint not null check (box_count > 0),
  slots_per_box smallint not null check (slots_per_box > 0),
  layout_version bigint not null default 0,
  unique (user_id, kind),
  unique (id, user_id)
);

create table public.boxes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  storage_id uuid not null,
  position smallint not null check (position >= 0),
  name text,
  unique (storage_id, position),
  unique (id, user_id),
  foreign key (storage_id, user_id) references public.storages (id, user_id) on delete cascade
);

create index boxes_user_id_idx on public.boxes (user_id);

create table public.owned_pokemon (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  form_id integer not null references public.forms (id),
  gender public.form_gender,
  is_shiny boolean not null default false,
  ball_id smallint references public.balls (id),
  origin_game_id smallint references public.games (id),
  ot_name text,
  ot_id text,
  nickname text,
  notes text,
  counts_for_living_dex boolean not null default true,
  box_id uuid,
  slot_index smallint check (slot_index >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (box_id, user_id) references public.boxes (id, user_id),
  constraint owned_pokemon_slot_pair check ((box_id is null) = (slot_index is null)),
  constraint owned_pokemon_slot_unique unique (box_id, slot_index) deferrable initially immediate
);

create index owned_pokemon_user_id_idx on public.owned_pokemon (user_id);
create index owned_pokemon_form_id_idx on public.owned_pokemon (form_id);

create trigger owned_pokemon_set_updated_at
before update on public.owned_pokemon
for each row execute function public.set_updated_at();

create function public.owned_pokemon_validate()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  form_row public.forms;
  species_gender_rate smallint;
  box_slots smallint;
begin
  select * into form_row from public.forms where id = new.form_id;

  if not form_row.is_storable then
    raise exception 'Form % cannot be stored in a box', form_row.slug using errcode = '23514';
  end if;

  if form_row.gender is not null then
    if new.gender is null then
      new.gender = form_row.gender;
    elsif new.gender <> form_row.gender then
      raise exception 'Form % is always %', form_row.slug, form_row.gender using errcode = '23514';
    end if;
  else
    select gender_rate into species_gender_rate from public.species where id = form_row.species_id;
    if species_gender_rate = -1 and new.gender is not null then
      raise exception 'Form % is genderless', form_row.slug using errcode = '23514';
    elsif species_gender_rate = 0 and new.gender = 'female' then
      raise exception 'Form % is always male', form_row.slug using errcode = '23514';
    elsif species_gender_rate = 8 and new.gender = 'male' then
      raise exception 'Form % is always female', form_row.slug using errcode = '23514';
    end if;
  end if;

  if new.box_id is not null then
    select s.slots_per_box into box_slots
    from public.boxes b
    join public.storages s on s.id = b.storage_id
    where b.id = new.box_id;

    if new.slot_index >= box_slots then
      raise exception 'Slot % is outside the box', new.slot_index using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

create trigger owned_pokemon_validate
before insert or update on public.owned_pokemon
for each row execute function public.owned_pokemon_validate();

create table public.living_dex_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  normal_kinds public.form_kind[] not null default '{default,regional,gender,alternate,cosmetic}',
  shiny_kinds public.form_kind[] not null default '{default,regional,gender,alternate,cosmetic}',
  updated_at timestamptz not null default now()
);

create trigger living_dex_settings_set_updated_at
before update on public.living_dex_settings
for each row execute function public.set_updated_at();

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.storages (user_id, kind, box_count, slots_per_box)
  values (new.id, 'home', 200, 30), (new.id, 'bank', 100, 30);

  insert into public.boxes (user_id, storage_id, position)
  select new.id, s.id, p
  from public.storages s
  cross join lateral generate_series(0, s.box_count - 1) p
  where s.user_id = new.id;

  insert into public.living_dex_settings (user_id) values (new.id);

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.saves enable row level security;
alter table public.save_form_progress enable row level security;
alter table public.storages enable row level security;
alter table public.boxes enable row level security;
alter table public.owned_pokemon enable row level security;
alter table public.living_dex_settings enable row level security;

create policy "Users read their saves" on public.saves
for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create their saves" on public.saves
for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update their saves" on public.saves
for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users delete their saves" on public.saves
for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Users read their progress" on public.save_form_progress
for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create their progress" on public.save_form_progress
for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update their progress" on public.save_form_progress
for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users delete their progress" on public.save_form_progress
for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Users read their storages" on public.storages
for select to authenticated using ((select auth.uid()) = user_id);

create policy "Users read their boxes" on public.boxes
for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users rename their boxes" on public.boxes
for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Users read their pokemon" on public.owned_pokemon
for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create their pokemon" on public.owned_pokemon
for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update their pokemon" on public.owned_pokemon
for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users delete their pokemon" on public.owned_pokemon
for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Users read their living dex settings" on public.living_dex_settings
for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users update their living dex settings" on public.living_dex_settings
for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.saves, public.save_form_progress, public.storages, public.boxes, public.owned_pokemon,
  public.living_dex_settings from anon, authenticated;

grant select, insert, update, delete on public.saves, public.save_form_progress, public.owned_pokemon to authenticated;
grant select on public.storages to authenticated;
grant select, update (name) on public.boxes to authenticated;
grant select, update (normal_kinds, shiny_kinds) on public.living_dex_settings to authenticated;
