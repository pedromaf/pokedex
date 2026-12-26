create table public.game_forms (
  version_group_id smallint not null references public.version_groups (id),
  form_id integer not null references public.forms (id),
  primary key (version_group_id, form_id)
);

create index game_forms_form_id_idx on public.game_forms (form_id);

alter table public.game_forms enable row level security;

create policy "Reference data is readable by everyone" on public.game_forms for select using (true);

grant select on public.game_forms to anon, authenticated;

create or replace view public.form_game_groups
with (security_invoker = true)
as
select gf.form_id, array_agg(gf.version_group_id order by gf.version_group_id) as version_group_ids
from public.game_forms gf
group by gf.form_id;

create or replace function public.form_in_game(target_form_id integer, target_game_id smallint)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.games g
    join public.game_forms gf on gf.version_group_id = g.version_group_id
    where g.id = target_game_id and gf.form_id = target_form_id
  ) or not exists (
    select 1
    from public.games g
    join public.game_forms gf on gf.version_group_id = g.version_group_id
    where g.id = target_game_id
  );
$$;
