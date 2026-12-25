create view public.form_game_groups
with (security_invoker = true)
as
select f.form_id, array_agg(distinct d.version_group_id order by d.version_group_id) as version_group_ids
from public.pokedex_entry_forms f
join public.pokedexes d on d.id = f.pokedex_id
where d.version_group_id is not null
group by f.form_id;

grant select on public.form_game_groups to anon, authenticated;
