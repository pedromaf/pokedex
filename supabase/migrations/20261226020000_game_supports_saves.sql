alter table public.games add column supports_saves boolean not null default true;

update public.games g
set supports_saves = vg.supports_saves and g.slug not in ('red-japan', 'blue-japan')
from public.version_groups vg
where vg.id = g.version_group_id;

update public.games set name = 'Green' where slug = 'green-japan';
