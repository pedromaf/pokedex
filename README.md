# Pokédex

Personal Pokédex tracker: per-game dexes (DLC dexes grouped with their base game), living dex and shiny living dex with every form, and mirrors of Pokémon HOME and Pokémon Bank boxes.

Universal Expo app (Android + web) backed by Supabase.

## Features

- **Games**: several saves per game, one dex tab per regional or DLC dex plus a combined view. Tap a card to cycle unseen, seen and caught; species with several forms open a sheet where each form (and its shiny) is marked on its own, or all at once.
- **Living dex**: normal and shiny, one card per species with a forms counter. Settings choose which form kinds count (regional, gender, alternate, cosmetic, held item). The forms sheet shows where each obtained form sits, opens its box, and adds missing forms to the first free HOME slots. Filters by status and generation, plus search.
- **Boxes**: HOME (300 boxes) and Bank (100 boxes), 30 slots each. Drag to move or swap, drag across boxes by holding over the arrows, select several Pokémon (tap or drag an area) and move them keeping their shape, reorder or swap whole boxes from the overview, open boxes in tabs and split view, drop on the trash to delete. Bank to HOME is one way, as in the real apps.
- **Sandbox**: try a new layout in a named draft, auto-organize it (national order, living dex order with reserved slots, by origin game, shinies apart) and apply it when ready.
- **Dashboard**: living dex, storage and save progress at a glance.
- **Backup**: export everything to a JSON file and import it back (web).
- **Sprites and cries**: self-hosted HOME renders and cries, current or classic style.
- Dark theme, Portuguese and English.

### Web shortcuts

| Key | Where | Action |
| --- | --- | --- |
| ← / → | Boxes | Previous or next box (or overview page) in the active pane |
| / | Game dex, living dex | Focus search |
| Esc | Search, sheets, dialogs | Clear search, close |
| Enter | Add Pokémon search | Pick the first match |
| Right-click | Game dex, living dex card | Open the forms and shiny sheet |

## Requirements

- Node.js 24+
- Docker Desktop (running) for the local Supabase stack

## Local setup

```sh
npm install
npm run db:start
cp .env.example .env.local
```

Fill `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local` with the publishable key printed by `npm run db:status`.

To open the app on a phone on the same network, set `EXPO_PUBLIC_SUPABASE_URL` to this machine's LAN IP instead of `127.0.0.1`.

### Updating an existing database

`npm run db:reset` wipes every account and Pokémon. To pick up new migrations and keep your data, run `npx supabase migration up` instead. Reference data fixes ship as migrations too, so the seed only matters for a fresh database.

## Accounts

The app opens on a sign-in screen. Locally, email confirmation is off, so creating an account signs you in right away. Each account gets a HOME storage (300 boxes) and a Pokémon Bank storage (100 boxes) on sign-up. Emails sent by the local stack appear in Mailpit, at the URL printed by `npm run db:status`.

## Sprites and cries

After `npm run db:reset`, run `npm run assets:build` to fill the `sprites` and `cries` buckets. Downloads are cached in `.cache/` (about 370 MB the first time), and later runs only upload files whose hash changed. To publish to a cloud project, set `ASSETS_SUPABASE_URL` and `ASSETS_SUPABASE_SECRET_KEY`.

The same run also prepares the Poké Ball icons, the game covers and the Pokédex data (one JSON file per species with stats, abilities, evolutions, learnsets, encounters and dex entries, generated from the pinned PokeAPI CSVs into `pokedata/`, so the app never calls PokeAPI). Cover sources are pinned in `data/overrides/covers.json` (libretro-thumbnails box art for older consoles, eShop art for Switch). To use your own picture for a game, drop it in `data/covers/<game-slug>.png` (or `.jpg`/`.webp`); that folder is ignored by git and wins over the configured source.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run web` | Start the dev server and open the web app |
| `npm run android` | Start the dev server and open the Android app |
| `npm run typecheck` | Type-check the project |
| `npm run lint` | Lint the project |
| `npm run db:start` / `db:stop` | Start or stop the local Supabase stack |
| `npm run db:reset` | Recreate the local database from migrations and seed |
| `npm run db:status` | Show local Supabase URLs and keys |
| `npm run db:test` | Run the pgTAP database tests |
| `npm run db:types` | Regenerate `src/data/database.types.ts` from the local database |
| `npm run e2e:web` | Export the web app and smoke-test sign-up, every tab, sign-out and sign-in in headless Microsoft Edge (needs the local stack and assets; deletes its test user) |
| `npm test` | Run the Vitest unit tests |
| `npm run assets:build` | Download HOME sprites and cries once, convert them to WebP/AAC and upload changed files to Supabase Storage |
| `npm run seed:build` | Regenerate `supabase/seeds` from PokeAPI and Pokémon Showdown data plus `data/overrides` |
