import { type Database } from './sql';

const V1 = `
CREATE TABLE saves (
  id TEXT PRIMARY KEY NOT NULL,
  game_id INTEGER NOT NULL,
  trainer_name TEXT NOT NULL CHECK (length(trim(trainer_name)) BETWEEN 1 AND 12),
  trainer_id TEXT NOT NULL CHECK (length(trainer_id) BETWEEN 1 AND 6 AND trainer_id NOT GLOB '*[^0-9]*'),
  name TEXT GENERATED ALWAYS AS (trainer_name || ' (' || trainer_id || ')') VIRTUAL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_opened_at TEXT NOT NULL
);

CREATE TABLE save_form_progress (
  save_id TEXT NOT NULL REFERENCES saves (id) ON DELETE CASCADE,
  form_id INTEGER NOT NULL,
  status TEXT CHECK (status IN ('seen', 'caught')),
  shiny_status TEXT CHECK (shiny_status IN ('seen', 'caught')),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (save_id, form_id),
  CHECK (status IS NOT NULL OR shiny_status IS NOT NULL)
);

CREATE TABLE save_mega_progress (
  save_id TEXT NOT NULL REFERENCES saves (id) ON DELETE CASCADE,
  form_id INTEGER NOT NULL,
  status TEXT CHECK (status IN ('seen', 'caught')),
  shiny_status TEXT CHECK (shiny_status IN ('seen', 'caught')),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (save_id, form_id),
  CHECK (status IS NOT NULL OR shiny_status IS NOT NULL)
);

CREATE TABLE storages (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('home', 'bank', 'save')),
  box_count INTEGER NOT NULL CHECK (box_count > 0),
  slots_per_box INTEGER NOT NULL CHECK (slots_per_box > 0),
  layout_version INTEGER NOT NULL DEFAULT 0,
  save_id TEXT REFERENCES saves (id) ON DELETE CASCADE,
  CHECK ((kind = 'save') = (save_id IS NOT NULL))
);
CREATE UNIQUE INDEX storages_kind_unique ON storages (kind) WHERE save_id IS NULL;
CREATE UNIQUE INDEX storages_save_unique ON storages (save_id) WHERE save_id IS NOT NULL;

CREATE TABLE boxes (
  id TEXT PRIMARY KEY NOT NULL,
  storage_id TEXT NOT NULL REFERENCES storages (id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  name TEXT CHECK (length(name) <= 16),
  default_number INTEGER NOT NULL,
  UNIQUE (storage_id, position)
);

CREATE TABLE owned_pokemon (
  id TEXT PRIMARY KEY NOT NULL,
  form_id INTEGER NOT NULL,
  gender TEXT CHECK (gender IN ('male', 'female')),
  is_shiny INTEGER NOT NULL DEFAULT 0,
  ball_id INTEGER,
  origin_game_id INTEGER,
  origin_pokedex_id INTEGER,
  origin_dex_national INTEGER NOT NULL DEFAULT 0,
  ot_name TEXT,
  ot_id TEXT,
  nickname TEXT,
  notes TEXT,
  counts_for_living_dex INTEGER NOT NULL DEFAULT 1,
  level INTEGER CHECK (level BETWEEN 1 AND 100),
  is_alpha INTEGER NOT NULL DEFAULT 0,
  has_gigantamax INTEGER NOT NULL DEFAULT 0,
  reached_home INTEGER NOT NULL DEFAULT 0,
  box_id TEXT REFERENCES boxes (id),
  slot_index INTEGER CHECK (slot_index >= 0),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK ((box_id IS NULL) = (slot_index IS NULL))
);
CREATE UNIQUE INDEX owned_pokemon_slot_unique ON owned_pokemon (box_id, slot_index) WHERE box_id IS NOT NULL;

CREATE TABLE living_dex_settings (
  id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
  normal_kinds TEXT NOT NULL,
  shiny_kinds TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE layout_drafts (
  id TEXT PRIMARY KEY NOT NULL,
  storage_id TEXT NOT NULL REFERENCES storages (id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
  base_layout_version INTEGER NOT NULL,
  box_order TEXT NOT NULL,
  placements TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE transfer_sessions (
  id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
  save_id TEXT NOT NULL UNIQUE REFERENCES saves (id) ON DELETE CASCADE,
  storage_id TEXT NOT NULL REFERENCES storages (id) ON DELETE CASCADE,
  moves TEXT NOT NULL DEFAULT '[]',
  renames TEXT NOT NULL DEFAULT '{}',
  revision INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE sync_meta (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT
);
`;

const V2 = `
CREATE TABLE home_registrations (
  id TEXT PRIMARY KEY NOT NULL,
  form_id INTEGER NOT NULL,
  is_shiny INTEGER NOT NULL DEFAULT 0,
  origin_game_id INTEGER,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX home_registrations_unique ON home_registrations (form_id, is_shiny, ifnull(origin_game_id, 0));

INSERT OR IGNORE INTO home_registrations (id, form_id, is_shiny, origin_game_id, created_at)
SELECT
  lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))), 2) || '-'
    || substr('89ab', 1 + abs(random()) % 4, 1) || substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6))),
  form_id, is_shiny, origin_game_id, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM (
  SELECT DISTINCT o.form_id, o.is_shiny, o.origin_game_id
  FROM owned_pokemon o
  LEFT JOIN boxes b ON b.id = o.box_id
  LEFT JOIN storages s ON s.id = b.storage_id
  WHERE o.reached_home = 1 OR (s.kind = 'home' AND s.save_id IS NULL)
);
`;

const V3 = `
CREATE TABLE save_form_progress_by_dex (
  save_id TEXT NOT NULL REFERENCES saves (id) ON DELETE CASCADE,
  pokedex_id INTEGER NOT NULL,
  form_id INTEGER NOT NULL,
  status TEXT CHECK (status IN ('seen', 'caught')),
  shiny_status TEXT CHECK (shiny_status IN ('seen', 'caught')),
  updated_at TEXT NOT NULL,
  PRIMARY KEY (save_id, pokedex_id, form_id),
  CHECK (status IS NOT NULL OR shiny_status IS NOT NULL)
);

INSERT INTO save_form_progress_by_dex (save_id, pokedex_id, form_id, status, shiny_status, updated_at)
SELECT p.save_id, d.id, p.form_id, p.status, p.shiny_status, p.updated_at
FROM save_form_progress p
JOIN saves s ON s.id = p.save_id
JOIN ref.games g ON g.id = s.game_id
JOIN ref.pokedexes d ON d.version_group_id = g.version_group_id
WHERE EXISTS (SELECT 1 FROM ref.pokedex_entry_forms ef WHERE ef.pokedex_id = d.id AND ef.form_id = p.form_id);

DROP TABLE save_form_progress;
ALTER TABLE save_form_progress_by_dex RENAME TO save_form_progress;
`;

const V4 = `
ALTER TABLE home_registrations ADD COLUMN origin_pokedex_id INTEGER;
ALTER TABLE home_registrations ADD COLUMN origin_dex_national INTEGER NOT NULL DEFAULT 0;
DROP INDEX home_registrations_unique;
CREATE UNIQUE INDEX home_registrations_unique ON home_registrations (
  form_id, is_shiny, ifnull(origin_game_id, 0), ifnull(origin_pokedex_id, 0), origin_dex_national
);

INSERT OR IGNORE INTO home_registrations (
  id, form_id, is_shiny, origin_game_id, origin_pokedex_id, origin_dex_national, created_at
)
SELECT
  lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))), 2) || '-'
    || substr('89ab', 1 + abs(random()) % 4, 1) || substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6))),
  form_id, is_shiny, origin_game_id, origin_pokedex_id, origin_dex_national, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM (
  SELECT DISTINCT o.form_id, o.is_shiny, o.origin_game_id, o.origin_pokedex_id, o.origin_dex_national
  FROM owned_pokemon o
  JOIN boxes b ON b.id = o.box_id
  JOIN storages s ON s.id = b.storage_id
  WHERE s.kind = 'home' AND s.save_id IS NULL
);

DELETE FROM home_registrations
WHERE origin_pokedex_id IS NULL AND origin_dex_national = 0 AND EXISTS (
  SELECT 1 FROM home_registrations r
  WHERE r.form_id = home_registrations.form_id AND r.is_shiny = home_registrations.is_shiny
    AND r.origin_game_id IS home_registrations.origin_game_id
    AND (r.origin_pokedex_id IS NOT NULL OR r.origin_dex_national = 1)
);
`;

const V5 = `
ALTER TABLE living_dex_settings ADD COLUMN save_dex_other_games INTEGER NOT NULL DEFAULT 1;
ALTER TABLE living_dex_settings ADD COLUMN save_dex_every_dex INTEGER NOT NULL DEFAULT 0;
`;

export const MIGRATIONS: readonly string[] = [V1, V2, V3, V4, V5];

export async function migrate(db: Database): Promise<number> {
  const row = await db.first<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  if (current > MIGRATIONS.length) throw new Error('Database schema is newer than this app supports');
  if (current === MIGRATIONS.length) return current;
  await db.transaction(async (tx) => {
    for (let version = current; version < MIGRATIONS.length; version += 1) {
      await tx.exec(MIGRATIONS[version]);
    }
    await tx.exec(`PRAGMA user_version = ${MIGRATIONS.length}`);
  });
  return MIGRATIONS.length;
}
