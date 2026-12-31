export type ReferenceTable =
  | 'species'
  | 'forms'
  | 'version_groups'
  | 'games'
  | 'balls'
  | 'pokedexes'
  | 'pokedex_entries'
  | 'pokedex_entry_forms'
  | 'form_version_groups'
  | 'form_game_groups'
  | 'game_balls'
  | 'mega_dex_entries';

export type { RowQuery } from '../local/reference';
