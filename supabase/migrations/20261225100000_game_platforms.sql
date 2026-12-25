create type public.game_platform as enum ('gb', 'gbc', 'gba', 'gamecube', 'ds', '3ds', 'switch', 'mobile');

alter table public.games
  add column platform public.game_platform,
  add column box_count smallint not null default 32 check (box_count > 0),
  add column slots_per_box smallint not null default 30 check (slots_per_box > 0),
  add column receives_transfers boolean not null default false;

insert into public.games (id, slug, name, version_group_id, sort_order)
select extra.id, extra.slug, extra.name, 7, extra.sort_order
from (values (101, 'firered-switch', 'FireRed (Switch)', 101), (102, 'leafgreen-switch', 'LeafGreen (Switch)', 102))
  as extra (id, slug, name, sort_order)
where exists (select 1 from public.version_groups where id = 7 and slug = 'firered-leafgreen')
on conflict (id) do nothing;

update public.games g
set platform = traits.platform::public.game_platform,
  box_count = traits.box_count,
  slots_per_box = traits.slots_per_box,
  receives_transfers = traits.receives_transfers
from (values
  ('red', 'gb', 12, 20, false),
  ('blue', 'gb', 12, 20, false),
  ('yellow', 'gb', 12, 20, false),
  ('gold', 'gbc', 14, 20, false),
  ('silver', 'gbc', 14, 20, false),
  ('crystal', 'gbc', 14, 20, false),
  ('ruby', 'gba', 14, 30, false),
  ('sapphire', 'gba', 14, 30, false),
  ('emerald', 'gba', 14, 30, false),
  ('firered', 'gba', 14, 30, false),
  ('leafgreen', 'gba', 14, 30, false),
  ('diamond', 'ds', 18, 30, false),
  ('pearl', 'ds', 18, 30, false),
  ('platinum', 'ds', 18, 30, false),
  ('heartgold', 'ds', 18, 30, false),
  ('soulsilver', 'ds', 18, 30, false),
  ('black', 'ds', 24, 30, false),
  ('white', 'ds', 24, 30, false),
  ('colosseum', 'gamecube', 3, 30, false),
  ('xd', 'gamecube', 8, 30, false),
  ('black-2', 'ds', 24, 30, false),
  ('white-2', 'ds', 24, 30, false),
  ('x', '3ds', 31, 30, true),
  ('y', '3ds', 31, 30, true),
  ('omega-ruby', '3ds', 31, 30, true),
  ('alpha-sapphire', '3ds', 31, 30, true),
  ('sun', '3ds', 32, 30, true),
  ('moon', '3ds', 32, 30, true),
  ('ultra-sun', '3ds', 32, 30, true),
  ('ultra-moon', '3ds', 32, 30, true),
  ('lets-go-pikachu', 'switch', 40, 25, true),
  ('lets-go-eevee', 'switch', 40, 25, true),
  ('sword', 'switch', 32, 30, true),
  ('shield', 'switch', 32, 30, true),
  ('brilliant-diamond', 'switch', 40, 30, true),
  ('shining-pearl', 'switch', 40, 30, true),
  ('legends-arceus', 'switch', 32, 30, true),
  ('scarlet', 'switch', 32, 30, true),
  ('violet', 'switch', 32, 30, true),
  ('red-japan', 'gb', 8, 30, false),
  ('green-japan', 'gb', 8, 30, false),
  ('blue-japan', 'gb', 8, 30, false),
  ('legends-za', 'switch', 32, 30, true),
  ('champions', 'switch', 32, 30, false),
  ('pokemon-go', 'mobile', 32, 30, false),
  ('firered-switch', 'switch', 14, 30, false),
  ('leafgreen-switch', 'switch', 14, 30, false)
) as traits (slug, platform, box_count, slots_per_box, receives_transfers)
where g.slug = traits.slug;

update public.games set platform = 'switch' where platform is null;

alter table public.games alter column platform set not null;
