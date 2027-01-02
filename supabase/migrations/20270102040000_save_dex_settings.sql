alter table public.living_dex_settings
  add column save_dex_other_games boolean not null default true,
  add column save_dex_every_dex boolean not null default false;

grant update (save_dex_other_games, save_dex_every_dex) on public.living_dex_settings to authenticated;
