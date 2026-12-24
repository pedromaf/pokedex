create table public.pokedexes (
  id smallint primary key,
  slug text not null unique,
  name text not null,
  version_group_id smallint not null references public.version_groups (id),
  dlc_version_group_id smallint references public.version_groups (id),
  sort_order smallint not null
);

create index pokedexes_version_group_id_idx on public.pokedexes (version_group_id);

create table public.pokedex_entries (
  pokedex_id smallint not null references public.pokedexes (id),
  species_id smallint not null references public.species (id),
  entry_number smallint not null,
  primary key (pokedex_id, species_id),
  unique (pokedex_id, entry_number)
);

create table public.pokedex_entry_forms (
  pokedex_id smallint not null,
  species_id smallint not null,
  form_id integer not null references public.forms (id),
  sort_order smallint not null,
  primary key (pokedex_id, species_id, form_id),
  foreign key (pokedex_id, species_id) references public.pokedex_entries (pokedex_id, species_id)
);

create index pokedex_entry_forms_form_id_idx on public.pokedex_entry_forms (form_id);

create function public.pokedex_entry_form_matches_species()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.forms f where f.id = new.form_id and f.species_id = new.species_id) then
    raise exception 'Form % does not belong to species %', new.form_id, new.species_id;
  end if;
  return new;
end;
$$;

create trigger pokedex_entry_forms_species_check
  before insert or update on public.pokedex_entry_forms
  for each row execute function public.pokedex_entry_form_matches_species();

alter table public.pokedexes enable row level security;
alter table public.pokedex_entries enable row level security;
alter table public.pokedex_entry_forms enable row level security;

create policy "Reference data is readable by everyone" on public.pokedexes for select using (true);
create policy "Reference data is readable by everyone" on public.pokedex_entries for select using (true);
create policy "Reference data is readable by everyone" on public.pokedex_entry_forms for select using (true);

grant select on public.pokedexes, public.pokedex_entries, public.pokedex_entry_forms to anon, authenticated;
