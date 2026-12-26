import { execFile, execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import ffmpegPath from 'ffmpeg-static';
import sharp from 'sharp';

import { buildPokedata } from '../pokedata/build.ts';
import { cachedFile, cachedText, cacheRoot } from '../seed/download.ts';
import { type AssetJob, planAssets, type PlannedForm } from './plan.ts';
import { ARTWORK_PREFIX } from './resolve.ts';

const SPRITES_COMMIT = 'd7b009d97244ac1454f6ef44ed808ad5b9f8edab';
const CRIES_COMMIT = 'b3a9044bb839b5e3152aaa536c7b463a0fcf0140';
const SPRITES_ROOT = 'sprites/pokemon/other/home';
const ARTWORK_ROOT = 'sprites/pokemon/other';
const CRIES_ROOT = 'cries/pokemon';
const ITEMS_ROOT = 'sprites/items';
const SPRITE_SIZE = 256;
const ICON_SIZE = 64;
const COVER_SIZE = 320;
const POKEDATA_COMMON = 'pokedata/common.json';
const POKEDATA_SPECIES = 'pokedata/species/{id}.json';
const LOCAL_COVERS = join(import.meta.dirname, '..', '..', 'data', 'covers');
const CONCURRENCY = 8;

const run = promisify(execFile);
const distRoot = join(cacheRoot, 'assets', 'dist');

type Manifest = {
  generatedAt: string;
  sources: { sprites: string; cries: string };
  forms: Record<number, Record<string, string>>;
  balls: Record<string, string>;
  megaStones: Record<string, string>;
  covers: Record<string, string>;
  marks: Record<string, string>;
  pokedata: { common: string; species: string; source: string };
  files: Record<string, string>;
};

type GitTree = { tree: { path: string; type: string; sha: string }[]; truncated: boolean };

function supabaseTarget(): { url: string; key: string } {
  const url = process.env.ASSETS_SUPABASE_URL;
  const key = process.env.ASSETS_SUPABASE_SECRET_KEY;
  if (url && key) return { url, key };

  const status = JSON.parse(
    execSync('npx supabase status -o json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }),
  ) as { API_URL: string; SECRET_KEY: string };
  return { url: status.API_URL, key: status.SECRET_KEY };
}

async function gitTree(repo: string, sha: string, recursive: boolean): Promise<GitTree> {
  const query = recursive ? '?recursive=1' : '';
  const text = await cachedText(
    `assets/trees/${repo.replace('/', '-')}-${sha}${recursive ? '-recursive' : ''}.json`,
    `https://api.github.com/repos/${repo}/git/trees/${sha}${query}`,
  );
  return JSON.parse(text) as GitTree;
}

async function listTree(repo: string, commit: string, root: string): Promise<Set<string>> {
  let sha = commit;
  for (const segment of root.split('/')) {
    const entry = (await gitTree(repo, sha, false)).tree.find((item) => item.path === segment && item.type === 'tree');
    if (!entry) throw new Error(`${root} not found in ${repo}@${commit}`);
    sha = entry.sha;
  }
  const tree = await gitTree(repo, sha, true);
  if (tree.truncated) throw new Error(`The tree of ${repo}/${root} is truncated`);
  return new Set(tree.tree.filter((entry) => entry.type === 'blob').map((entry) => entry.path));
}

async function loadForms(client: SupabaseClient): Promise<PlannedForm[]> {
  const forms: PlannedForm[] = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await client
      .from('forms')
      .select('id, slug, species_id, form_slug, is_default, pokemon_id, sprite_female')
      .order('id')
      .range(from, from + pageSize - 1);
    if (error) throw error;
    for (const row of data) {
      forms.push({
        id: row.id,
        slug: row.slug,
        speciesId: row.species_id,
        formSlug: row.form_slug,
        isDefault: row.is_default,
        pokemonId: row.pokemon_id,
        spriteFemale: row.sprite_female,
      });
    }
    if (data.length < pageSize) break;
  }
  return forms;
}

async function loadBallJobs(client: SupabaseClient, itemFiles: ReadonlySet<string>) {
  const { data, error } = await client.from('balls').select('slug').order('sort_order');
  if (error) throw error;
  const balls: Record<string, string> = {};
  const jobs: AssetJob[] = [];
  for (const { slug } of data) {
    if (!itemFiles.has(`${slug}.png`)) continue;
    const target = `balls/${slug}.webp`;
    jobs.push({ type: 'icon', source: `${ITEMS_ROOT}/${slug}.png`, bucket: 'sprites', target });
    balls[slug] = target;
  }
  return { jobs, balls };
}

async function loadMegaStoneJobs(client: SupabaseClient, itemFiles: ReadonlySet<string>) {
  const { data, error } = await client.from('mega_dex_entries').select('stone_slug').order('sort_order');
  if (error) throw error;
  const megaStones: Record<string, string> = {};
  const jobs: AssetJob[] = [];
  for (const { stone_slug: slug } of data) {
    if (!slug || megaStones[slug]) continue;
    if (!itemFiles.has(`${slug}.png`)) {
      console.warn(`  mega stone ${slug} has no sprite`);
      continue;
    }
    const target = `mega-stones/${slug}.webp`;
    jobs.push({ type: 'icon', source: `${ITEMS_ROOT}/${slug}.png`, bucket: 'sprites', target });
    megaStones[slug] = target;
  }
  return { jobs, megaStones };
}

type CoverSource = { libretro: string; file: string } | { url: string };

type CoverConfig = {
  libretro: Record<string, { repo: string; commit: string }>;
  games: Record<string, CoverSource>;
};

type CoverJob = { slug: string; local: string | null; url: string | null; target: string };

async function loadCoverJobs(): Promise<CoverJob[]> {
  const config = JSON.parse(
    await readFile(join(import.meta.dirname, '..', '..', 'data', 'overrides', 'covers.json'), 'utf8'),
  ) as CoverConfig;
  const local = new Map<string, string>();
  if (existsSync(LOCAL_COVERS)) {
    for (const name of await readdir(LOCAL_COVERS)) {
      const match = /^(.+)\.(png|jpe?g|webp)$/i.exec(name);
      if (match) local.set(match[1], join(LOCAL_COVERS, name));
    }
  }
  const slugs = new Set([...Object.keys(config.games), ...local.keys()]);
  return [...slugs].sort().map((slug) => {
    const source = config.games[slug];
    let url: string | null = null;
    if (source && 'url' in source) url = source.url;
    else if (source) {
      const repo = config.libretro[source.libretro];
      url = `https://raw.githubusercontent.com/libretro-thumbnails/${repo.repo}/${repo.commit}/Named_Boxarts/${encodeURIComponent(source.file)}`;
    }
    return { slug, local: local.get(slug) ?? null, url, target: `covers/${slug}.webp` };
  });
}

async function prepareCover(job: CoverJob): Promise<string> {
  const outputPath = join(distRoot, 'sprites', job.target);
  const extension = job.url ? (/\.(png|jpe?g|webp)$/i.exec(job.url)?.[1] ?? 'img') : 'img';
  const rawPath =
    job.local ??
    (await cachedFile(`assets/raw/covers/${hashOf(Buffer.from(job.url ?? ''))}.${extension}`, job.url ?? ''));
  await mkdir(dirname(outputPath), { recursive: true });
  await sharp(rawPath)
    .resize(COVER_SIZE, COVER_SIZE, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 84, effort: 5 })
    .toFile(outputPath);
  return outputPath;
}

async function prepareMarks(): Promise<Record<string, string>> {
  const sources = JSON.parse(
    await readFile(join(import.meta.dirname, '..', '..', 'data', 'overrides', 'marks.json'), 'utf8'),
  ) as Record<string, string>;
  const marks: Record<string, string> = {};
  for (const [name, url] of Object.entries(sources)) {
    const target = `marks/${name}.webp`;
    const outputPath = join(distRoot, 'sprites', target);
    const rawPath = await cachedFile(`assets/raw/marks/${hashOf(Buffer.from(url))}.png`, url);
    await mkdir(dirname(outputPath), { recursive: true });
    await sharp(rawPath)
      .trim()
      .resize(ICON_SIZE, ICON_SIZE, { fit: 'inside', withoutEnlargement: true })
      .webp({ lossless: true })
      .toFile(outputPath);
    marks[name] = target;
  }
  return marks;
}

async function mapLimit<T>(items: T[], limit: number, task: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      await task(item);
    }
  });
  await Promise.all(workers);
}

function sourceUrl(job: AssetJob): string {
  if (job.type === 'icon') return `https://raw.githubusercontent.com/PokeAPI/sprites/${SPRITES_COMMIT}/${job.source}`;
  return job.type === 'sprite'
    ? `https://raw.githubusercontent.com/PokeAPI/sprites/${SPRITES_COMMIT}/${job.source.startsWith(ARTWORK_PREFIX) ? ARTWORK_ROOT : SPRITES_ROOT}/${job.source}`
    : `https://raw.githubusercontent.com/PokeAPI/cries/${CRIES_COMMIT}/${CRIES_ROOT}/${job.source}`;
}

function rawCachePath(job: AssetJob): string {
  if (job.type === 'icon') return `assets/raw/sprites-${SPRITES_COMMIT}/${job.source}`;
  return job.type === 'sprite'
    ? `assets/raw/sprites-${SPRITES_COMMIT}/${job.source}`
    : `assets/raw/cries-${CRIES_COMMIT}/${job.source}`;
}

async function convert(job: AssetJob, rawPath: string, outputPath: string): Promise<void> {
  await mkdir(dirname(outputPath), { recursive: true });
  if (job.type === 'icon') {
    const trimmed = await sharp(rawPath).trim().png().toBuffer({ resolveWithObject: true });
    const scale = Math.max(1, Math.floor(ICON_SIZE / Math.max(trimmed.info.width, trimmed.info.height)));
    await sharp(trimmed.data)
      .resize(trimmed.info.width * scale, trimmed.info.height * scale, { kernel: 'nearest' })
      .webp({ lossless: true })
      .toFile(outputPath);
    return;
  }
  if (job.type === 'sprite') {
    await sharp(rawPath)
      .resize(SPRITE_SIZE, SPRITE_SIZE, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 82, alphaQuality: 90, effort: 5 })
      .toFile(outputPath);
    return;
  }
  if (!ffmpegPath) throw new Error('ffmpeg-static did not provide a binary for this platform');
  await run(ffmpegPath, ['-y', '-loglevel', 'error', '-i', rawPath, '-vn', '-ac', '1', '-c:a', 'aac', '-b:a', '64k', outputPath]);
}

function hashOf(content: Buffer): string {
  return createHash('sha256').update(content).digest('hex').slice(0, 16);
}

async function remoteManifest(client: SupabaseClient): Promise<Manifest | null> {
  const { data, error } = await client.storage.from('sprites').download('manifest.json');
  if (error || !data) return null;
  return JSON.parse(await data.text()) as Manifest;
}

async function main() {
  const target = supabaseTarget();
  const client = createClient(target.url, target.key, { auth: { persistSession: false } });

  const forms = await loadForms(client);
  const artworkFiles = await listTree('PokeAPI/sprites', SPRITES_COMMIT, `${ARTWORK_ROOT}/official-artwork`);
  const spriteFiles = new Set([
    ...(await listTree('PokeAPI/sprites', SPRITES_COMMIT, SPRITES_ROOT)),
    ...[...artworkFiles].map((path) => `${ARTWORK_PREFIX}${path}`),
  ]);
  const cryFiles = await listTree('PokeAPI/cries', CRIES_COMMIT, CRIES_ROOT);
  const itemFiles = await listTree('PokeAPI/sprites', SPRITES_COMMIT, ITEMS_ROOT);
  const plan = planAssets(forms, spriteFiles, cryFiles);
  const ballPlan = await loadBallJobs(client, itemFiles);
  const megaStonePlan = await loadMegaStoneJobs(client, itemFiles);
  const jobs = [...plan.jobs, ...ballPlan.jobs, ...megaStonePlan.jobs];
  console.log(`${forms.length} forms, ${jobs.length} files to produce`);

  let done = 0;
  const files: Record<string, string> = {};
  await mapLimit(jobs, CONCURRENCY, async (job) => {
    const outputPath = join(distRoot, job.bucket, job.target);
    if (!existsSync(outputPath)) {
      const rawPath = await cachedFile(rawCachePath(job), sourceUrl(job));
      await convert(job, rawPath, outputPath);
    }
    files[`${job.bucket}/${job.target}`] = hashOf(await readFile(outputPath));
    done++;
    if (done % 250 === 0) console.log(`  prepared ${done}/${jobs.length}`);
  });

  const coverJobs = await loadCoverJobs();
  const covers: Record<string, string> = {};
  await mapLimit(coverJobs, CONCURRENCY, async (job) => {
    try {
      files[`sprites/${job.target}`] = hashOf(await readFile(await prepareCover(job)));
      covers[job.slug] = job.target;
    } catch (error) {
      console.warn(`  cover for ${job.slug} skipped: ${(error as Error).message}`);
    }
  });
  console.log(`${Object.keys(covers).length} game covers`);

  const marks = await prepareMarks();
  for (const target of Object.values(marks)) files[`sprites/${target}`] = hashOf(await readFile(join(distRoot, 'sprites', target)));

  const pokedata = await buildPokedata();
  const dataFiles = new Map<string, string>([[POKEDATA_COMMON, JSON.stringify(pokedata.common)]]);
  for (const entry of pokedata.species) dataFiles.set(POKEDATA_SPECIES.replace('{id}', String(entry.id)), JSON.stringify(entry));
  for (const [target, content] of dataFiles) {
    const outputPath = join(distRoot, 'sprites', target);
    await mkdir(dirname(outputPath), { recursive: true });
    await writeFile(outputPath, content);
    files[`sprites/${target}`] = hashOf(Buffer.from(content));
  }
  console.log(`${dataFiles.size} Pokédex data files`);

  const manifest: Manifest = {
    generatedAt: new Date().toISOString(),
    sources: { sprites: SPRITES_COMMIT, cries: CRIES_COMMIT },
    forms: plan.forms as Manifest['forms'],
    balls: ballPlan.balls,
    megaStones: megaStonePlan.megaStones,
    covers: Object.fromEntries(Object.entries(covers).sort(([a], [b]) => a.localeCompare(b))),
    marks,
    pokedata: { common: POKEDATA_COMMON, species: POKEDATA_SPECIES, source: pokedata.common.source },
    files: Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b))),
  };

  const previous = await remoteManifest(client);
  const uploads = [
    ...jobs.map((job) => ({
      bucket: job.bucket,
      target: job.target,
      contentType: job.type === 'cry' ? 'audio/mp4' : 'image/webp',
    })),
    ...Object.values(covers).map((target) => ({ bucket: 'sprites' as const, target, contentType: 'image/webp' })),
    ...Object.values(marks).map((target) => ({ bucket: 'sprites' as const, target, contentType: 'image/webp' })),
    ...[...dataFiles.keys()].map((target) => ({ bucket: 'sprites' as const, target, contentType: 'application/json' })),
  ];
  const changed = uploads.filter((job) => {
    const key = `${job.bucket}/${job.target}`;
    return previous?.files[key] !== manifest.files[key];
  });
  console.log(`uploading ${changed.length} changed files`);

  let uploaded = 0;
  await mapLimit(changed, CONCURRENCY, async (job) => {
    const content = await readFile(join(distRoot, job.bucket, job.target));
    const { error } = await client.storage.from(job.bucket).upload(job.target, content, {
      upsert: true,
      contentType: job.contentType,
      cacheControl: '86400',
    });
    if (error) throw new Error(`Upload of ${job.bucket}/${job.target} failed: ${error.message}`);
    uploaded++;
    if (uploaded % 250 === 0) console.log(`  uploaded ${uploaded}/${changed.length}`);
  });

  const manifestJson = JSON.stringify(manifest);
  await writeFile(join(distRoot, 'manifest.json'), manifestJson);
  const { error } = await client.storage.from('sprites').upload('manifest.json', manifestJson, {
    upsert: true,
    contentType: 'application/json',
    cacheControl: '60',
  });
  if (error) throw new Error(`Upload of the manifest failed: ${error.message}`);

  await writeFile(join(cacheRoot, 'assets', 'gaps.json'), JSON.stringify(plan.gaps, null, 2));
  console.log(`gaps: ${plan.gaps.length} forms (details in .cache/assets/gaps.json)`);
  for (const gap of plan.gaps.slice(0, 15)) console.log(`  ${gap.slug}: missing ${gap.missing.join(', ')}`);
}

await main();
