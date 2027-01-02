import { execSync } from 'node:child_process';
import { join } from 'node:path';

import { createClient } from '@supabase/supabase-js';
import { chromium, type Locator, type Page } from 'playwright-core';

import { serveStatic } from './static-server.ts';

const root = join(import.meta.dirname, '..', '..');
const outputDir = join(root, 'dist', 'e2e-web');
const port = 8095;
const baseUrl = `http://localhost:${port}`;
const routes = ['/', '/games', '/living-dex', '/home-dex', '/pokedex', '/storage', '/settings'];
const forbiddenHosts = ['pokeapi.co', 'raw.githubusercontent.com', 'github.com', 'api.github.com'];
const darkBackground = 'rgb(11, 12, 17)';
const email = `e2e-${Date.now()}@example.com`;
const password = 'e2e-password';

const status = JSON.parse(
  execSync('npx supabase status -o json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }),
) as { API_URL: string; SECRET_KEY: string };
const admin = createClient(status.API_URL, status.SECRET_KEY, { auth: { persistSession: false } });

execSync(`npx expo export -p web --output-dir "${outputDir}"`, { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] });
const server = await serveStatic(outputDir, port);
const browser = await chromium.launch({ channel: process.env.E2E_BROWSER_CHANNEL ?? 'msedge', headless: true });
const context = await browser.newContext({ viewport: { width: 420, height: 860 }, locale: 'pt-BR' });
const page = await context.newPage();
const failures: string[] = [];
let step = 'start';

page.on('console', (message) => {
  if (message.type() === 'error') failures.push(`${step}: console error: ${message.text()}`);
});
page.on('response', (response) => {
  if (response.status() >= 400) failures.push(`${step}: ${response.status()} from ${response.url()}`);
});
page.on('pageerror', (error) => failures.push(`${step}: page error: ${error.message}`));
page.on('request', (request) => {
  const host = new URL(request.url()).host;
  if (forbiddenHosts.includes(host)) failures.push(`${step}: request to ${host}`);
});

async function expectDarkBody() {
  const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  if (background !== darkBackground) failures.push(`${step}: body background is ${background}`);
}

async function submitCredentials(target: Page, secret: string) {
  await target.getByTestId('auth-email').fill(email);
  await target.getByTestId('auth-password').fill(secret);
  await target.getByTestId('auth-submit').click();
}

async function expectAttribute(locator: Locator, name: string, value: string) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    if ((await locator.getAttribute(name)) === value) return;
    await page.waitForTimeout(200);
  }
  failures.push(`${step}: expected ${name}="${value}", got "${await locator.getAttribute(name)}"`);
}

async function userId() {
  const { data } = await admin.auth.admin.listUsers();
  const user = data.users.find((candidate) => candidate.email === email);
  if (!user) throw new Error('cannot find the e2e user');
  return user.id;
}

async function pokemonStorage(formId: number) {
  const { data } = await admin
    .from('owned_pokemon')
    .select('ot_name, ot_id, box_id')
    .eq('user_id', await userId())
    .eq('form_id', formId)
    .single();
  const { data: box } = await admin.from('boxes').select('storage_id').eq('id', data?.box_id).single();
  const { data: storage } = await admin.from('storages').select('kind').eq('id', box?.storage_id).single();
  return { otName: data?.ot_name, otId: data?.ot_id, kind: storage?.kind };
}

async function expectText(locator: Locator, text: string) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    if ((await locator.textContent())?.includes(text)) return;
    await page.waitForTimeout(200);
  }
  failures.push(`${step}: expected text "${text}", got "${await locator.textContent()}"`);
}

async function addPokemon(slot: string, query: string, speciesId: number) {
  await page.getByTestId(slot).click();
  await pickSpecies(query, speciesId);
}

async function pickSpecies(query: string, speciesId: number, keepOpen = false) {
  await page.getByTestId('add-pokemon-search').fill(query);
  await page.getByTestId(`add-species-${speciesId}`).click();
  const sheet = page.getByTestId('pokemon-sheet');
  const confirm = page.getByTestId('add-confirm');
  await sheet.or(confirm).first().waitFor({ timeout: 15000 });
  if (await confirm.isVisible()) {
    if (await confirm.isDisabled()) await page.getByTestId(`add-form-${speciesId}`).click();
    await confirm.click();
  }
  await sheet.waitFor({ timeout: 15000 });
  if (!keepOpen) await page.getByTestId('pokemon-sheet-close').click();
}

async function acceptConfirm() {
  await page.getByTestId('confirm-accept').click();
}

async function centerOf(testId: string) {
  const box = await page.getByTestId(testId).boundingBox();
  if (!box) throw new Error(`cannot find ${testId}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function glide(start: { x: number; y: number }, end: { x: number; y: number }) {
  for (let step = 1; step <= 12; step += 1) {
    await page.mouse.move(start.x + ((end.x - start.x) * step) / 12, start.y + ((end.y - start.y) * step) / 12);
  }
}

async function dragBetween(fromTestId: string, toTestId: string) {
  const start = await centerOf(fromTestId);
  const end = await centerOf(toTestId);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await glide(start, end);
  await page.mouse.up();
}

async function dragThrough(fromTestId: string, stops: { testId: string; holdMs: number }[], toTestId: string) {
  let at = await centerOf(fromTestId);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  for (const stop of stops) {
    const next = await centerOf(stop.testId);
    await glide(at, next);
    const started = Date.now();
    for (let tick = 0; Date.now() - started < stop.holdMs; tick += 1) {
      await page.mouse.move(next.x + (tick % 2), next.y);
      await page.waitForTimeout(40);
    }
    at = next;
  }
  const end = await centerOf(toTestId);
  await glide(at, end);
  await page.mouse.up();
}

async function dragVia(fromTestId: string, viaTestId: string, toTestId: string) {
  await dragThrough(fromTestId, [{ testId: viaTestId, holdMs: 700 }], toTestId);
}

async function expectSignedIn() {
  await page.waitForURL((url) => !url.pathname.startsWith('/sign-in'), { timeout: 15000 });
}

try {
  step = 'signed out';
  await page.goto(`${baseUrl}/settings`, { waitUntil: 'networkidle' });
  await page.getByTestId('auth-email').waitFor({ timeout: 15000 });
  await expectDarkBody();
  console.log('checked sign-in redirect');

  step = 'sign up';
  await page.getByRole('radio', { name: 'Criar conta' }).click();
  await submitCredentials(page, password);
  await expectSignedIn();
  console.log('checked sign up');

  for (const route of routes) {
    step = route;
    await page.goto(`${baseUrl}${route}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    if (new URL(page.url()).pathname.startsWith('/sign-in')) failures.push(`${route}: redirected to sign-in`);
    await expectDarkBody();

    if (route === '/settings') {
      const sprite = await page.locator('img').first().getAttribute('src');
      if (!sprite?.startsWith('/pack/sprites/')) {
        failures.push(`${route}: preview sprite is not served from the bundled pack (${sprite})`);
      }
      const loaded = await page
        .locator('img')
        .first()
        .evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0);
      if (!loaded) failures.push(`${route}: preview sprite did not load`);
      const shownEmail = await page.getByTestId('account-email').textContent();
      if (shownEmail !== email) failures.push(`${route}: account shows ${shownEmail}`);
    }
    console.log(`checked ${route}`);
  }

  step = 'create save';
  await page.goto(`${baseUrl}/games`, { waitUntil: 'networkidle' });
  await page.getByTestId('new-save-scarlet').click();
  await page.getByTestId('save-trainer-name').fill('E2E');
  await page.getByTestId('save-trainer-id').fill('12345');
  await page.getByTestId('save-submit').click();
  await page.waitForURL((url) => url.pathname === '/games/save', { timeout: 15000 });
  console.log('checked create save');

  step = 'quick toggle';
  const sprigatito = page.getByTestId('species-card-906');
  await sprigatito.waitFor({ timeout: 20000 });
  await sprigatito.click();
  await sprigatito.click();
  await expectAttribute(sprigatito, 'aria-label', 'Sprigatito, Capturado');
  console.log('checked quick toggle');

  step = 'forms sheet';
  const oinkologne = page.getByTestId('species-card-916');
  await oinkologne.click();
  await page.getByTestId('form-row-10423').getByRole('radio', { name: 'Capturado' }).click();
  await page.getByTestId('species-forms-close').click();
  await expectText(oinkologne, '◈ 1/2');
  console.log('checked forms sheet');

  step = 'persisted progress';
  await page.waitForTimeout(1000);
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByTestId('species-card-906').waitFor({ timeout: 20000 });
  await expectAttribute(page.getByTestId('species-card-906'), 'aria-label', 'Sprigatito, Capturado');
  await expectText(page.getByTestId('species-card-916'), '◈ 1/2');
  console.log('checked persisted progress');

  step = 'shiny dex';
  await page.getByTestId('dex-mode-shiny').click();
  await page.waitForURL((url) => url.searchParams.get('mode') === 'shiny');
  await expectAttribute(page.getByTestId('species-card-906'), 'aria-label', 'Sprigatito');
  await page.getByTestId('species-caught-906').click();
  await expectAttribute(page.getByTestId('species-card-906'), 'aria-label', 'Sprigatito, Capturado');
  await page.getByTestId('species-caught-906').click();
  await expectAttribute(page.getByTestId('species-card-906'), 'aria-label', 'Sprigatito, Visto');
  console.log('checked shiny dex');

  step = 'bulk actions';
  await page.getByTestId('dex-bulk-markSeen').click();
  await page.getByTestId('confirm-dialog').waitFor();
  await page.getByTestId('confirm-accept').click();
  await expectAttribute(page.getByTestId('species-card-909'), 'aria-label', 'Fuecoco, Visto');
  await page.getByTestId('dex-bulk-unmarkSeen').click();
  await page.getByTestId('confirm-accept').click();
  await expectAttribute(page.getByTestId('species-card-906'), 'aria-label', 'Sprigatito');
  await expectAttribute(page.getByTestId('species-card-909'), 'aria-label', 'Fuecoco');
  await page.getByTestId('dex-mode-normal').click();
  await expectAttribute(page.getByTestId('species-card-906'), 'aria-label', 'Sprigatito, Capturado');
  console.log('checked bulk actions');

  step = 'filters';
  await page.getByTestId('dex-filter').click();
  await page.getByTestId('dex-filter-missing').click();
  await page.getByTestId('species-card-906').waitFor({ state: 'detached', timeout: 5000 });
  await page.getByTestId('species-card-909').waitFor({ timeout: 5000 });
  await page.getByTestId('dex-filter').click();
  await page.getByTestId('dex-filter-caught').click();
  await page.getByTestId('species-card-909').waitFor({ state: 'detached', timeout: 5000 });
  await page.getByTestId('species-card-906').waitFor({ timeout: 5000 });
  console.log('checked filters');

  step = 'games screen';
  const firstSave = () => page.getByTestId('games-my-saves').locator('[data-testid^="save-"]').first();
  await page.goto(`${baseUrl}/games`, { waitUntil: 'networkidle' });
  await expectAttribute(firstSave(), 'aria-label', 'E2E (12345), Scarlet');
  await page.getByTestId('games-add-save').click();
  await page.getByTestId('save-game').waitFor();
  if (await page.getByTestId('save-trainer-name').isEditable())
    failures.push('games screen: trainer name editable before choosing a game');
  await page.getByTestId('save-modal-close').click();
  await page.getByTestId('new-save-emerald').click();
  await page.getByTestId('save-trainer-name').fill('Ash');
  await page.getByTestId('save-trainer-id').fill('456');
  await page.getByTestId('save-submit').click();
  await page.waitForURL((url) => url.pathname === '/games/save', { timeout: 15000 });
  await page.goto(`${baseUrl}/games`, { waitUntil: 'networkidle' });
  await expectAttribute(firstSave(), 'aria-label', 'Ash (456), Emerald');
  await page.getByTestId('games-platform').click();
  await page.getByTestId('games-platform-switch').click();
  await page.getByTestId('game-emerald').waitFor({ state: 'detached', timeout: 5000 });
  await page.getByTestId('game-firered-switch').waitFor({ timeout: 5000 });
  await page.getByTestId('games-platform').click();
  await page.getByTestId('games-platform-all').click();
  await firstSave().click();
  await page.waitForURL((url) => url.pathname === '/games/save', { timeout: 15000 });
  await page.getByTestId('save-edit').click();
  await page.getByTestId('save-delete').click();
  await page.getByTestId('save-confirm-delete').click();
  await page.waitForURL((url) => url.pathname === '/games', { timeout: 15000 });
  await expectAttribute(firstSave(), 'aria-label', 'E2E (12345), Scarlet');
  await firstSave().click();
  await page.waitForURL((url) => url.pathname === '/games/save', { timeout: 15000 });
  console.log('checked games screen');

  step = 'delete save';
  await page.getByTestId('save-edit').click();
  await page.getByTestId('save-delete').click();
  await page.getByTestId('save-confirm-delete').click();
  await page.waitForURL((url) => url.pathname === '/games', { timeout: 15000 });
  await page.getByTestId('new-save-scarlet').waitFor();
  if ((await page.getByText('E2E (12345)').count()) > 0) failures.push('delete save: save still listed');
  console.log('checked delete save');

  step = 'boxes';
  await page.goto(`${baseUrl}/storage`, { waitUntil: 'networkidle' });
  await addPokemon('home-slot-0', 'pikachu', 25);
  await expectAttribute(page.getByTestId('home-slot-0'), 'aria-label', 'Pikachu');
  await dragBetween('home-slot-0', 'home-slot-7');
  await expectAttribute(page.getByTestId('home-slot-7'), 'aria-label', 'Pikachu');
  console.log('checked add and drag in HOME');

  step = 'drag across boxes';
  await dragVia('home-slot-7', 'home-next-box', 'home-slot-7');
  await expectText(page.getByTestId('home-box-title'), 'Caixa 2');
  await expectAttribute(page.getByTestId('home-slot-7'), 'aria-label', 'Pikachu');
  await dragVia('home-slot-7', 'home-previous-box', 'home-slot-7');
  await expectText(page.getByTestId('home-box-title'), 'Caixa 1');
  await expectAttribute(page.getByTestId('home-slot-7'), 'aria-label', 'Pikachu');
  console.log('checked drag across boxes');

  step = 'move a selected group';
  await addPokemon('home-slot-8', 'charm', 4);
  await page.getByTestId('home-select-pokemon').click();
  await page.getByTestId('home-slot-7').click();
  await page.getByTestId('home-slot-8').click();
  await expectText(page.getByTestId('home-box-meta'), '2 selecionados');
  await dragBetween('home-slot-7', 'home-slot-13');
  await expectAttribute(page.getByTestId('home-slot-13'), 'aria-label', 'Pikachu');
  await expectAttribute(page.getByTestId('home-slot-14'), 'aria-label', 'Charmander');
  await expectAttribute(page.getByTestId('home-slot-7'), 'aria-label', 'Espaço 8 vazio');
  console.log('checked group move keeping its shape');

  step = 'select an area';
  await page.getByTestId('home-select-pokemon').click();
  await page.getByTestId('home-select-pokemon').click();
  await expectText(page.getByTestId('home-box-meta'), '0 selecionados');
  await dragBetween('home-slot-12', 'home-slot-14');
  await expectText(page.getByTestId('home-box-meta'), '2 selecionados');
  console.log('checked area selection');

  step = 'group into free slots';
  await dragBetween('home-slot-13', 'home-slot-5');
  await acceptConfirm();
  await expectAttribute(page.getByTestId('home-slot-0'), 'aria-label', 'Pikachu');
  await expectAttribute(page.getByTestId('home-slot-1'), 'aria-label', 'Charmander');
  console.log('checked group move into free slots');

  step = 'open boxes while dragging';
  await dragThrough(
    'home-slot-0',
    [
      { testId: 'home-box-title', holdMs: 900 },
      { testId: 'home-overview-box-1', holdMs: 2000 },
    ],
    'home-slot-7',
  );
  await expectText(page.getByTestId('home-box-title'), 'Caixa 2');
  await expectAttribute(page.getByTestId('home-slot-7'), 'aria-label', 'Pikachu');
  await expectAttribute(page.getByTestId('home-slot-8'), 'aria-label', 'Charmander');
  await page.getByTestId('home-select-pokemon').click();
  await page.getByTestId('home-slot-8').click();
  await page.getByTestId('pokemon-edit').click();
  await page.getByTestId('pokemon-delete').click();
  await page.getByTestId('pokemon-confirm-delete').click();
  await expectAttribute(page.getByTestId('home-slot-8'), 'aria-label', 'Espaço 9 vazio');
  await dragVia('home-slot-7', 'home-previous-box', 'home-slot-7');
  await expectText(page.getByTestId('home-box-title'), 'Caixa 1');
  await expectAttribute(page.getByTestId('home-slot-7'), 'aria-label', 'Pikachu');
  console.log('checked opening boxes while dragging');

  step = 'sandbox';
  await page.getByTestId('sandbox-start').click();
  await page.getByTestId('sandbox-bar').waitFor({ timeout: 15000 });
  await dragBetween('home-slot-7', 'home-slot-9');
  await expectAttribute(page.getByTestId('home-slot-9'), 'aria-label', 'Pikachu');
  await expectText(page.getByTestId('sandbox-summary'), '1 Pokémon');
  await page.getByTestId('sandbox-exit').click();
  await expectAttribute(page.getByTestId('home-slot-7'), 'aria-label', 'Pikachu');
  await page.getByTestId('sandbox-start').click();
  await page.locator('[data-testid^="draft-open-"]').first().click();
  await expectAttribute(page.getByTestId('home-slot-9'), 'aria-label', 'Pikachu');
  await page.getByTestId('sandbox-sort').click();
  await page.getByTestId('sort-shinyApart').click();
  await page.locator('[data-testid="home-slot-9"][aria-label="Pikachu"]').waitFor({ state: 'detached' });
  if ((await page.getByTestId('home-slot-0').getAttribute('aria-label'))?.includes('vazio')) {
    failures.push('sandbox: auto-sort left the first slot empty');
  }
  await page.getByTestId('sandbox-discard').click();
  await acceptConfirm();
  await page.getByTestId('sandbox-bar').waitFor({ state: 'detached', timeout: 10000 });
  await expectAttribute(page.getByTestId('home-slot-7'), 'aria-label', 'Pikachu');
  await page.getByTestId('sandbox-start').click();
  await page.getByTestId('sandbox-bar').waitFor({ timeout: 15000 });
  await dragBetween('home-slot-7', 'home-slot-9');
  await page.getByTestId('sandbox-apply').click();
  await acceptConfirm();
  await page.getByTestId('sandbox-bar').waitFor({ state: 'detached', timeout: 15000 });
  await expectAttribute(page.getByTestId('home-slot-9'), 'aria-label', 'Pikachu');
  await dragBetween('home-slot-9', 'home-slot-7');
  await expectAttribute(page.getByTestId('home-slot-7'), 'aria-label', 'Pikachu');
  console.log('checked sandbox');

  step = 'bank to home';
  await page.goto(`${baseUrl}/storage/bank`, { waitUntil: 'networkidle' });
  await addPokemon('bank-slot-0', 'bulba', 1);
  await page.getByTestId('bank-slot-0').click();
  await page.getByTestId('pokemon-send-home').click();
  await acceptConfirm();
  await expectAttribute(page.getByTestId('bank-slot-0'), 'aria-label', 'Espaço 1 vazio');
  await page.goto(`${baseUrl}/storage/home`, { waitUntil: 'networkidle' });
  await expectAttribute(page.getByTestId('home-slot-0'), 'aria-label', 'Bulbasaur');
  console.log('checked Bank to HOME transfer');

  step = 'delete pokemon';
  await page.getByTestId('home-slot-7').click();
  await page.getByTestId('pokemon-summary-level').waitFor({ timeout: 10000 });
  await page.getByTestId('pokemon-edit').click();
  await page.getByTestId('pokemon-sheet-close').click();
  await page.getByTestId('pokemon-summary-level').waitFor({ timeout: 10000 });
  await page.getByTestId('pokemon-edit').click();
  await page.getByTestId('pokemon-delete').click();
  await page.getByTestId('pokemon-confirm-delete').click();
  await expectAttribute(page.getByTestId('home-slot-7'), 'aria-label', 'Espaço 8 vazio');
  console.log('checked delete Pokémon');

  step = 'trash';
  await addPokemon('home-slot-29', 'squirt', 7);
  await expectAttribute(page.getByTestId('home-slot-29'), 'aria-label', 'Squirtle');
  await dragBetween('home-slot-29', 'trash-zone');
  await acceptConfirm();
  await expectAttribute(page.getByTestId('home-slot-29'), 'aria-label', 'Espaço 30 vazio');
  console.log('checked drag to trash');

  step = 'living dex';
  await page.goto(`${baseUrl}/living-dex?record=registered`, { waitUntil: 'networkidle' });
  await page.getByTestId('living-progress-species').waitFor({ timeout: 15000 });
  await page.getByTestId('app-bar-menu').click();
  await page.getByTestId('sidebar-storage-home').click();
  await page.getByTestId('home-slot-29').waitFor({ timeout: 15000 });
  await addPokemon('home-slot-29', 'ivys', 2);
  await page.getByTestId('home-slot-29').click();
  await page.getByTestId('pokemon-edit').click();
  await page.getByTestId('pokemon-delete').click();
  await page.getByTestId('pokemon-confirm-delete').click();
  await expectAttribute(page.getByTestId('home-slot-29'), 'aria-label', 'Espaço 30 vazio');
  await page.getByTestId('app-bar-menu').click();
  await page.getByTestId('sidebar-living-dex').click();
  await page.getByTestId('living-record-registered').click();
  await page.getByTestId('living-search').fill('ivy');
  await page.getByTestId('species-card-1').waitFor({ state: 'detached', timeout: 10000 });
  await page.getByTestId('species-card-2').click();
  await page.getByTestId('living-remove-2').waitFor({ timeout: 10000 });
  await page.getByTestId('living-forms-close').click();
  await page.goto(`${baseUrl}/storage/home`, { waitUntil: 'networkidle' });
  await addPokemon('home-slot-29', 'ivys', 2);
  await expectAttribute(page.getByTestId('home-slot-29'), 'aria-label', 'Ivysaur');
  await page.goto(`${baseUrl}/living-dex`, { waitUntil: 'networkidle' });
  await page.getByTestId('living-search').fill('ivy');
  await page.getByTestId('species-card-1').waitFor({ state: 'detached', timeout: 10000 });
  await page.getByTestId('species-card-2').click();
  await page.getByTestId('living-forms-pokedex').click();
  await page.waitForURL((url) => url.pathname === '/pokedex/detail' && url.searchParams.get('id') === '2');
  await expectText(page.getByTestId('pokedex-panel-data'), '#0002');
  await page.goto(`${baseUrl}/living-dex`, { waitUntil: 'networkidle' });
  await page.getByTestId('living-search').fill('ivy');
  await page.getByTestId('species-card-1').waitFor({ state: 'detached', timeout: 10000 });
  await page.getByTestId('species-card-2').click();
  await page.getByTestId('living-search-2').click();
  await page.waitForURL((url) => url.pathname === '/storage/home');
  await page.getByTestId('box-search-results-sheet').waitFor({ timeout: 15000 });
  await page.locator('[data-testid^="box-search-result-"]').first().click();
  const ivysaur = page.locator('[data-testid^="home-slot-"][aria-label="Ivysaur"]');
  await ivysaur.waitFor({ timeout: 15000 });
  await ivysaur.click();
  await page.getByTestId('pokemon-edit').click();
  await page.getByTestId('pokemon-delete').click();
  await page.getByTestId('pokemon-confirm-delete').click();
  await ivysaur.waitFor({ state: 'detached', timeout: 15000 });
  await page.getByTestId('box-search-filters').click();
  await expectText(page.getByTestId('box-filter-species'), 'Ivysaur');
  await page.getByTestId('box-filter-done').click();
  await page.getByTestId('box-search-clear-filters').click();
  await page.getByTestId('box-search-clear-filters').waitFor({ state: 'detached', timeout: 10000 });
  await page.goto(`${baseUrl}/living-dex?record=registered`, { waitUntil: 'networkidle' });
  await page.getByTestId('living-search').fill('ivy');
  await page.getByTestId('species-card-1').waitFor({ state: 'detached', timeout: 10000 });
  await page.getByTestId('species-card-2').click();
  await page.getByTestId('living-remove-2').click();
  await acceptConfirm();
  await page.getByTestId('living-forms-sheet').waitFor({ state: 'detached', timeout: 10000 });
  await page.getByTestId('living-record-stored').click();
  await page.waitForURL((url) => url.searchParams.get('record') === 'stored');
  await page.goto(`${baseUrl}/living-dex`, { waitUntil: 'networkidle' });
  await page.getByTestId('living-mode-shiny').click();
  await page.getByTestId('living-filter').click();
  await page.getByTestId('living-filter-missing').click();
  await page.getByTestId('species-card-1').waitFor({ timeout: 15000 });
  await page.getByTestId('species-card-1').click();
  await page.waitForTimeout(500);
  if (await page.getByTestId('living-forms-sheet').isVisible()) {
    throw new Error('Living Dex opened a sheet for a missing species');
  }
  console.log('checked living dex');

  step = 'home dex';
  await page.goto(`${baseUrl}/home-dex`, { waitUntil: 'networkidle' });
  await expectText(page.getByTestId('home-dex-national'), '/ 1025');
  await page.getByTestId('home-dex-national').click();
  await page.waitForURL((url) => url.pathname === '/home-dex/view' && url.searchParams.get('id') === 'national');
  await page.getByTestId('home-dex-filter').click();
  await page.getByTestId('home-dex-filter-registered').click();
  await page.getByTestId('species-card-2').waitFor({ state: 'detached', timeout: 10000 });
  await page.getByTestId('species-card-1').click();
  await expectText(page.getByTestId('home-dex-sheet-status'), 'Registrada');
  await page.getByTestId('home-dex-search-home').click();
  await page.waitForURL((url) => url.pathname === '/storage/home');
  await page.getByTestId('box-search-results-sheet').waitFor({ timeout: 15000 });
  await expectText(page.getByTestId('box-search-results-sheet'), 'Bulbasaur');
  await page.getByTestId('box-search-results-close').click();
  await page.getByTestId('box-search-filters').click();
  await page.getByTestId('box-filter-clear').click();
  await page.getByTestId('box-filter-done').click();
  await page.goto(`${baseUrl}/home-dex/view?id=national`, { waitUntil: 'networkidle' });
  await page.getByTestId('home-dex-filter').click();
  await page.getByTestId('home-dex-filter-registered').click();
  await page.getByTestId('species-card-7').click();
  await expectText(page.getByTestId('home-dex-sheet-status'), 'Registrada');
  await page.getByTestId('home-dex-remove').click();
  await acceptConfirm();
  await page.getByTestId('species-card-7').waitFor({ state: 'detached', timeout: 10000 });
  await page.getByTestId('home-dex-record-stored').click();
  await page.waitForURL((url) => url.searchParams.get('record') === 'stored');
  await page.getByTestId('species-card-1').waitFor({ timeout: 10000 });
  const slugId = async (table: 'games' | 'pokedexes', slug: string) =>
    (await admin.from(table).select('id').eq('slug', slug).single()).data?.id;
  const kitakamiId = await slugId('pokedexes', 'kitakami');
  const paldeaId = await slugId('pokedexes', 'paldea');
  const { data: lastHomeBox } = await admin
    .from('boxes')
    .select('id, storages!inner(kind)')
    .eq('user_id', await userId())
    .eq('storages.kind', 'home')
    .eq('position', 29)
    .single();
  const wooper = await admin
    .from('owned_pokemon')
    .insert({
      user_id: await userId(),
      form_id: 194,
      origin_game_id: await slugId('games', 'scarlet'),
      origin_pokedex_id: kitakamiId,
      box_id: lastHomeBox?.id,
      slot_index: 0,
    })
    .select('id')
    .single();
  if (wooper.error) throw new Error(wooper.error.message);
  await page.goto(`${baseUrl}/home-dex/view?id=${kitakamiId}`, { waitUntil: 'networkidle' });
  await page.getByTestId('home-dex-filter').click();
  await page.getByTestId('home-dex-filter-registered').click();
  await page.getByTestId('species-card-194').waitFor({ timeout: 15000 });
  await page.goto(`${baseUrl}/home-dex/view?id=${paldeaId}`, { waitUntil: 'networkidle' });
  await page.getByTestId('home-dex-filter').click();
  await page.getByTestId('home-dex-filter-missing').click();
  await page.getByTestId('species-card-194').waitFor({ timeout: 15000 });
  await admin.from('owned_pokemon').delete().eq('id', wooper.data.id);
  await admin.from('home_registrations').delete().eq('user_id', await userId()).eq('form_id', 194);
  console.log('checked home dex');

  step = 'dashboard';
  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await page.getByTestId('dashboard-storage-home').waitFor({ timeout: 15000 });
  await page.getByTestId('dashboard-living-shiny').click();
  await page.waitForURL((url) => url.pathname === '/living-dex' && url.searchParams.get('mode') === 'shiny');
  console.log('checked dashboard');

  step = 'backup';
  await page.goto(`${baseUrl}/settings`, { waitUntil: 'networkidle' });
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup-export').click()]);
  const backupPath = await download.path();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByTestId('backup-import').click()]);
  await chooser.setFiles(backupPath);
  await acceptConfirm();
  await expectText(page.getByTestId('backup-status'), 'Backup importado');
  console.log('checked backup');

  step = 'sign out';
  await page.getByTestId('account-sign-out').click();
  await page.getByTestId('auth-email').waitFor({ timeout: 15000 });
  console.log('checked sign out');

  step = 'wrong password';
  await submitCredentials(page, 'not-the-password');
  await page.getByRole('alert').waitFor({ timeout: 15000 });
  console.log('checked wrong password');

  step = 'sign in';
  await submitCredentials(page, password);
  await expectSignedIn();
  console.log('checked sign in');

  step = 'mobile drawer';
  await page.goto(`${baseUrl}/games`, { waitUntil: 'networkidle' });
  await page.getByTestId('app-bar-menu').click();
  await page.getByTestId('app-drawer').waitFor({ timeout: 15000 });
  await page.getByTestId('sidebar-settings').click();
  await page.getByTestId('account-email').waitFor({ timeout: 15000 });
  await page.getByTestId('app-drawer').waitFor({ state: 'detached', timeout: 15000 });
  console.log('checked mobile drawer');

  step = 'desktop sidebar';
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${baseUrl}/games`, { waitUntil: 'networkidle' });
  await page.getByTestId('sidebar-settings').click();
  await page.getByTestId('account-email').waitFor({ timeout: 15000 });
  await page.getByTestId('sidebar-storage').click();
  await page.getByTestId('home-grid').waitFor({ timeout: 15000 });
  console.log('checked desktop sidebar');

  step = 'split boxes';
  await page.getByTestId('box-split').click();
  await page.getByTestId('home-split-next-box').click();
  await expectText(page.getByTestId('home-split-box-title'), 'Caixa 2');
  await dragBetween('home-slot-0', 'home-split-slot-3');
  await expectAttribute(page.getByTestId('home-split-slot-3'), 'aria-label', 'Bulbasaur');
  await expectAttribute(page.getByTestId('home-slot-0'), 'aria-label', 'Espaço 1 vazio');
  console.log('checked drag between split panes');

  step = 'box overview';
  await page.getByTestId('home-box-title').click();
  await expectAttribute(page.getByTestId('home-overview-box-1'), 'aria-label', 'Caixa 2, 1/30');
  await page.getByTestId('home-overview-box-1').click();
  await expectAttribute(page.getByTestId('home-slot-3'), 'aria-label', 'Bulbasaur');
  console.log('checked box overview');

  step = 'storage submenu';
  await page.getByTestId('sidebar-storage-bank').click();
  await page.getByTestId('bank-grid').waitFor({ timeout: 15000 });
  if ((await page.getByTestId('home-grid').filter({ visible: true }).count()) > 0) {
    failures.push('storage submenu: HOME still visible on the Bank page');
  }
  await page.getByTestId('sidebar-storage-home').click();
  await page.getByTestId('home-split-grid').waitFor({ timeout: 15000 });
  await expectAttribute(page.getByTestId('home-slot-3'), 'aria-label', 'Bulbasaur');
  console.log('checked storage submenu');

  step = 'drop on overview';
  await page.getByTestId('home-split-box-title').click();
  await page.getByTestId('home-split-overview-box-4').waitFor({ timeout: 15000 });
  await dragBetween('home-slot-3', 'home-split-overview-box-4');
  await expectAttribute(page.getByTestId('home-split-overview-box-4'), 'aria-label', 'Caixa 5, 1/30');
  await expectAttribute(page.getByTestId('home-slot-3'), 'aria-label', 'Espaço 4 vazio');
  console.log('checked drop on overview');

  step = 'swap boxes';
  await dragBetween('home-split-overview-box-4', 'home-split-overview-box-0');
  await expectAttribute(page.getByTestId('home-split-overview-box-0'), 'aria-label', 'Caixa 5, 1/30');
  await expectAttribute(page.getByTestId('home-split-overview-box-4'), 'aria-label', 'Caixa 1, 0/30');
  console.log('checked swap boxes');

  step = 'reorder selected boxes';
  await page.getByTestId('home-split-select-boxes').click();
  await page.getByTestId('home-split-overview-box-0').click();
  await page.getByTestId('home-split-overview-box-2').click();
  await page.getByTestId('home-split-box-move-mode').click();
  await dragBetween('home-split-overview-box-0', 'home-split-overview-box-5');
  await expectAttribute(page.getByTestId('home-split-overview-box-5'), 'aria-label', 'Caixa 5, 1/30');
  await expectAttribute(page.getByTestId('home-split-overview-box-6'), 'aria-label', 'Caixa 3, 0/30');
  await expectAttribute(page.getByTestId('home-split-overview-box-0'), 'aria-label', 'Caixa 2, 0/30');
  console.log('checked reorder selected boxes');

  step = 'select boxes by area';
  await page.getByTestId('home-split-select-boxes').click();
  await page.getByTestId('home-split-select-boxes').click();
  await expectText(page.getByTestId('home-split-overview-meta'), '0 selecionadas');
  await dragBetween('home-split-overview-box-7', 'home-split-overview-box-14');
  await expectText(page.getByTestId('home-split-overview-meta'), '4 selecionadas');
  console.log('checked box area selection');

  step = 'save boxes';
  await page.goto(`${baseUrl}/games`, { waitUntil: 'networkidle' });
  await page.getByTestId('new-save-scarlet').click();
  await page.getByTestId('save-trainer-name').fill('Boxes');
  await page.getByTestId('save-trainer-id').fill('54321');
  await page.getByTestId('save-submit').click();
  await page.waitForURL((url) => url.pathname === '/games/save', { timeout: 15000 });
  const saveUrl = page.url();
  await page.getByTestId('save-open-boxes').click();
  await page.waitForURL((url) => url.pathname === '/games/boxes', { timeout: 15000 });
  await page.getByTestId('save-grid').waitFor({ timeout: 15000 });
  await page.getByTestId('save-slot-0').click();
  await page.getByTestId('add-pokemon-search').fill('pidgey');
  await page.waitForTimeout(500);
  if ((await page.getByTestId('add-species-16').count()) > 0) {
    failures.push('save boxes: Pidgey is offered for a Scarlet save');
  }
  await pickSpecies('pikachu', 25);
  await expectAttribute(page.getByTestId('save-slot-0'), 'aria-label', 'Pikachu');
  const created = await pokemonStorage(25);
  if (created.otName !== 'Boxes' || created.otId !== '54321') {
    failures.push(`save boxes: OT not filled from the save (${created.otName} / ${created.otId})`);
  }
  await page.getByTestId('save-slot-1').click();
  await pickSpecies('fuecoco', 909, true);
  await page.getByTestId('pokemon-level').fill('37');
  await page.getByTestId('pokemon-gender-female').click();
  await page.getByTestId('pokemon-save').click();
  await page.getByTestId('pokemon-sheet').waitFor({ state: 'hidden' });
  await page.getByTestId('save-slot-2').click();
  await pickSpecies('quaxly', 912, true);
  const rememberedLevel = await page.getByTestId('pokemon-level').inputValue();
  if (rememberedLevel !== '37') {
    failures.push(`save boxes: a new Pokémon did not reuse the last level (${rememberedLevel})`);
  }
  const quaxly = await admin.from('owned_pokemon').select('gender').eq('user_id', await userId()).eq('form_id', 912).single();
  if (quaxly.data?.gender !== 'female') {
    failures.push(`save boxes: a new Pokémon did not reuse the last gender (${quaxly.data?.gender})`);
  }
  await page.getByTestId('pokemon-sheet-close').click();
  for (const slot of ['save-slot-1', 'save-slot-2']) {
    await page.getByTestId(slot).click();
    await page.getByTestId('pokemon-edit').click();
    await page.getByTestId('pokemon-delete').click();
    await page.getByTestId('pokemon-confirm-delete').click();
    await expectAttribute(page.getByTestId(slot), 'aria-label', `Espaço ${slot === 'save-slot-1' ? 2 : 3} vazio`);
  }
  await page.goto(saveUrl, { waitUntil: 'networkidle' });
  await expectAttribute(page.getByTestId('species-card-25'), 'aria-label', 'Pikachu, Capturado');
  await page.getByTestId('dex-tab-kitakami').click();
  await expectAttribute(page.getByTestId('species-card-25'), 'aria-label', 'Pikachu');
  await page.getByTestId('dex-tab-paldea').click();
  await expectAttribute(page.getByTestId('species-card-25'), 'aria-label', 'Pikachu, Capturado');
  await page.getByTestId('save-edit').click();
  await page.getByTestId('save-trainer-name').fill('Boxer');
  await page.getByTestId('save-submit').click();
  await page.getByTestId('confirm-warning').waitFor({ timeout: 10000 });
  await page.getByTestId('confirm-accept').click();
  await page.getByTestId('save-modal').waitFor({ state: 'hidden' });
  const renamed = await pokemonStorage(25);
  if (renamed.otName !== 'Boxer' || renamed.otId !== '54321') {
    failures.push(`save boxes: the save trainer change did not reach its Pokémon (${renamed.otName} / ${renamed.otId})`);
  }
  await page.getByTestId('dex-record-stored').click();
  await page.waitForURL((url) => url.searchParams.get('record') === 'stored');
  await expectAttribute(page.getByTestId('species-card-25'), 'aria-label', 'Pikachu, Capturado');
  if ((await page.getByTestId('species-caught-25').count()) > 0) {
    failures.push('save boxes: the stored save dex can still be marked by hand');
  }
  console.log('checked save boxes');

  step = 'transfer session';
  const { data: homeBoxes } = await admin
    .from('boxes')
    .select('id, position, storages!inner(kind), owned_pokemon(id)')
    .eq('user_id', await userId())
    .eq('storages.kind', 'home')
    .gte('position', 2)
    .lt('position', 30)
    .order('position');
  const emptyBox = homeBoxes?.find((box) => box.owned_pokemon.length === 0);
  if (!emptyBox) throw new Error('no empty HOME box on the first page');
  await admin.from('owned_pokemon').insert({ user_id: await userId(), form_id: 906, box_id: emptyBox.id, slot_index: 0 });
  await page.getByTestId('save-open-boxes').click();
  await page.getByTestId('connect-to-storage').click();
  await page.waitForURL((url) => url.pathname === '/storage/home', { timeout: 15000 });
  await expectAttribute(page.getByTestId('save-split-slot-0'), 'aria-label', 'Pikachu');
  await page.reload({ waitUntil: 'networkidle' });
  await expectAttribute(page.getByTestId('save-split-slot-0'), 'aria-label', 'Pikachu');
  await page.getByTestId('box-tab-new-0').click();
  await dragBetween('save-split-slot-0', 'home-overview-box-1');
  await expectAttribute(page.getByTestId('save-split-slot-0'), 'aria-label', 'Espaço 1 vazio');
  if ((await pokemonStorage(25))?.kind !== 'save') {
    failures.push('transfer session: Pikachu left the save before saving');
  }
  const outside = await admin
    .from('owned_pokemon')
    .insert({ user_id: await userId(), form_id: 1, box_id: emptyBox.id, slot_index: 1 });
  if (outside.error?.hint !== 'session_locked') {
    failures.push('transfer session: HOME accepted a change outside the session');
  }
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByTestId(`home-overview-box-${emptyBox.position}`).waitFor({ timeout: 15000 });
  await page.getByTestId('save-split-box-title').click();
  await dragBetween(`home-overview-box-${emptyBox.position}`, 'save-split-overview-box-1');
  await expectAttribute(page.getByTestId('save-split-overview-box-1'), 'aria-label', 'Caixa 2, 1/30');
  await page.goto(saveUrl, { waitUntil: 'networkidle' });
  await page.getByTestId('species-card-906').waitFor({ timeout: 15000 });
  if ((await page.getByTestId('species-card-906').getAttribute('aria-label'))?.includes('Capturado')) {
    failures.push('transfer session: the save dex changed before saving');
  }
  await page.getByTestId('save-open-boxes').click();
  await page.getByTestId('confirm-dialog').waitFor({ timeout: 15000 });
  await page.getByTestId('confirm-cancel').click();
  await page.goto(`${baseUrl}/storage/home`, { waitUntil: 'networkidle' });
  await page.getByTestId('session-save').click();
  await acceptConfirm();
  await page.getByTestId('session-save').waitFor({ state: 'detached', timeout: 15000 });
  if ((await pokemonStorage(25))?.kind !== 'home') {
    failures.push('transfer session: Pikachu did not reach HOME after saving');
  }
  await page.goto(saveUrl, { waitUntil: 'networkidle' });
  await expectAttribute(page.getByTestId('species-card-906'), 'aria-label', 'Sprigatito, Capturado');
  await page.getByTestId('save-open-boxes').click();
  await page.getByTestId('connect-to-storage').click();
  await page.waitForURL((url) => url.pathname === '/storage/home', { timeout: 15000 });
  await page.getByTestId('save-split-box-title').click();
  await dragBetween('save-split-overview-box-1', `home-overview-box-${emptyBox.position}`);
  await expectAttribute(page.getByTestId('save-split-overview-box-1'), 'aria-label', 'Caixa 2, 0/30');
  await page.getByTestId('session-cancel').click();
  await acceptConfirm();
  await page.getByTestId('session-cancel').waitFor({ state: 'detached', timeout: 15000 });
  if ((await pokemonStorage(906))?.kind !== 'save') {
    failures.push('transfer session: canceling did not keep Sprigatito in the save');
  }
  console.log('checked transfer session');

  step = 'box search';
  await page.goto(`${baseUrl}/storage/home`, { waitUntil: 'networkidle' });
  await page.getByTestId('box-search-input').fill('pikachu');
  await page.getByTestId('box-search-results').click();
  await page.getByTestId('box-search-results-sheet').waitFor({ timeout: 15000 });
  const results = page.locator('[data-testid^="box-search-result-"]');
  if ((await results.count()) === 0) failures.push('box search: no result for Pikachu in HOME');
  else {
    await results.first().click();
    await page.getByTestId('box-search-results-sheet').waitFor({ state: 'detached', timeout: 15000 });
  }
  await page.getByTestId('box-search-input').fill('');
  console.log('checked box search');

  step = 'pokedex detail';
  await page.goto(`${baseUrl}/pokedex`, { waitUntil: 'networkidle' });
  await page.getByTestId('pokedex-species-25').click();
  await expectText(page.getByTestId('pokedex-panel-stats'), '320');
  await expectText(page.getByTestId('pokedex-panel-evolution'), 'Raichu');
  await page.getByTestId('pokedex-moves-game').click();
  await page.getByTestId('pokedex-moves-game-option-7').click();
  await expectText(page.getByTestId('pokedex-panel-moves'), 'Thunderbolt');
  await page.getByTestId('pokedex-locations-game').click();
  await page.getByTestId('pokedex-locations-game-option-1').click();
  await expectText(page.getByTestId('pokedex-panel-locations'), 'Viridian Forest');
  await page.getByTestId('pokedex-evolution-26').click();
  await expectText(page.getByTestId('pokedex-panel-data'), '#0026');
  console.log('checked pokedex detail');
} catch (error) {
  failures.push(`${step}: ${error instanceof Error ? error.message : String(error)}`);
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
  const { data } = await admin.auth.admin.listUsers();
  const user = data.users.find((candidate) => candidate.email === email);
  if (user) await admin.auth.admin.deleteUser(user.id);
}

const expected = (failure: string) => failure.startsWith('wrong password: ') && failure.includes('400');
const unexpected = failures.filter((failure) => !expected(failure));

if (unexpected.length > 0) {
  console.error(unexpected.join('\n'));
  process.exitCode = 1;
} else {
  console.log('web smoke test passed');
}
