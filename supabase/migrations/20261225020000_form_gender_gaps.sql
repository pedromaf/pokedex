update public.forms
set gender = 'male'
where slug in (
  'pikachu-original-cap', 'pikachu-hoenn-cap', 'pikachu-sinnoh-cap', 'pikachu-unova-cap',
  'pikachu-kalos-cap', 'pikachu-alola-cap', 'pikachu-partner-cap', 'pikachu-world-cap'
);

update public.forms
set gender = 'male', form_name = 'Hisuian Form (Male)'
where slug = 'sneasel-hisui';

insert into public.forms (
  id, species_id, slug, form_slug, name, form_name, kind, region_id, gender, is_default, is_storable,
  introduced_in_version_group_id, pokemon_id, sprite_female, sort_order
)
select
  200000 + f.id, f.species_id, 'sneasel-hisui-female', 'hisui-female', f.name, 'Hisuian Form (Female)', 'gender',
  f.region_id, 'female', false, true, f.introduced_in_version_group_id, f.pokemon_id, true, f.sort_order + 5
from public.forms f
where f.slug = 'sneasel-hisui'
on conflict (id) do nothing;

insert into public.pokedex_entry_forms (pokedex_id, species_id, form_id, sort_order)
select e.pokedex_id, e.species_id, 200000 + e.form_id, e.sort_order + 1
from public.pokedex_entry_forms e
join public.forms f on f.id = e.form_id
where f.slug = 'sneasel-hisui'
on conflict do nothing;

update public.owned_pokemon o
set form_id = 200000 + o.form_id
from public.forms f
where f.id = o.form_id and f.slug = 'sneasel-hisui' and o.gender = 'female';

update public.owned_pokemon o
set gender = 'male'
from public.forms f
where f.id = o.form_id and f.gender = 'male' and o.gender is distinct from 'male';
