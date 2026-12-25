create view public.form_version_groups
with (security_invoker = true)
as
select f.form_id, array_agg(distinct d.version_group_id order by d.version_group_id) as version_group_ids
from public.pokedex_entry_forms f
join public.pokedexes d on d.id = f.pokedex_id
where d.slug not like '%national'
group by f.form_id;

grant select on public.form_version_groups to anon, authenticated;
