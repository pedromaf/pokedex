create type public.form_kind as enum (
  'default',
  'regional',
  'gender',
  'alternate',
  'cosmetic',
  'held_item',
  'battle_only',
  'mega',
  'gigantamax',
  'unobtainable'
);

create type public.form_gender as enum ('male', 'female');

create table public.regions (
  id smallint primary key,
  slug text not null unique,
  name text not null
);

create table public.generations (
  id smallint primary key,
  slug text not null unique,
  main_region_id smallint references public.regions (id)
);

create table public.version_groups (
  id smallint primary key,
  slug text not null unique,
  name text not null,
  generation_id smallint not null references public.generations (id),
  parent_id smallint references public.version_groups (id),
  sort_order smallint not null,
  home_compatible boolean not null default false,
  bank_compatible boolean not null default false
);

create table public.games (
  id smallint primary key,
  slug text not null unique,
  name text not null,
  version_group_id smallint not null references public.version_groups (id),
  sort_order smallint not null
);

create index games_version_group_id_idx on public.games (version_group_id);

create table public.species (
  id smallint primary key,
  slug text not null unique,
  name text not null,
  generation_id smallint not null references public.generations (id),
  gender_rate smallint not null,
  has_gender_differences boolean not null,
  is_legendary boolean not null,
  is_mythical boolean not null
);

create table public.forms (
  id integer primary key,
  species_id smallint not null references public.species (id),
  slug text not null unique,
  form_slug text,
  name text not null,
  form_name text,
  kind public.form_kind not null,
  region_id smallint references public.regions (id),
  gender public.form_gender,
  is_default boolean not null,
  is_storable boolean not null,
  introduced_in_version_group_id smallint not null references public.version_groups (id),
  pokemon_id integer not null,
  sprite_female boolean not null default false,
  sort_order integer not null
);

create index forms_species_id_idx on public.forms (species_id);

create unique index forms_one_default_per_species_idx on public.forms (species_id) where is_default;

alter table public.regions enable row level security;
alter table public.generations enable row level security;
alter table public.version_groups enable row level security;
alter table public.games enable row level security;
alter table public.species enable row level security;
alter table public.forms enable row level security;

create policy "Reference data is readable by everyone" on public.regions for select using (true);
create policy "Reference data is readable by everyone" on public.generations for select using (true);
create policy "Reference data is readable by everyone" on public.version_groups for select using (true);
create policy "Reference data is readable by everyone" on public.games for select using (true);
create policy "Reference data is readable by everyone" on public.species for select using (true);
create policy "Reference data is readable by everyone" on public.forms for select using (true);

grant select on public.regions, public.generations, public.version_groups, public.games, public.species, public.forms
  to anon, authenticated;
