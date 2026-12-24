# Pokédex

Personal Pokédex tracker: per-game dexes (DLC dexes grouped with their base game), living dex and shiny living dex with every form, and mirrors of Pokémon HOME and Pokémon Bank boxes.

Universal Expo app (Android + web) backed by Supabase.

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

## Sprites and cries

After `npm run db:reset`, run `npm run assets:build` to fill the `sprites` and `cries` buckets. Downloads are cached in `.cache/` (about 370 MB the first time), and later runs only upload files whose hash changed. To publish to a cloud project, set `ASSETS_SUPABASE_URL` and `ASSETS_SUPABASE_SECRET_KEY`.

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
| `npm run e2e:web` | Export the web app and smoke-test every tab in headless Microsoft Edge (needs the local stack and assets) |
| `npm test` | Run the Vitest unit tests |
| `npm run assets:build` | Download HOME sprites and cries once, convert them to WebP/AAC and upload changed files to Supabase Storage |
| `npm run seed:build` | Regenerate `supabase/seeds` from PokeAPI and Pokémon Showdown data plus `data/overrides` |
