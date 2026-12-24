alter table public.forms add column shiny_available boolean not null default true;

update public.forms
set shiny_available = false
where slug in (
  'pikachu-original-cap', 'pikachu-hoenn-cap', 'pikachu-sinnoh-cap', 'pikachu-unova-cap',
  'pikachu-kalos-cap', 'pikachu-alola-cap', 'pikachu-partner-cap', 'pikachu-world-cap'
);
