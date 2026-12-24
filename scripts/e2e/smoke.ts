import { execSync } from 'node:child_process';
import { join } from 'node:path';

import { createClient } from '@supabase/supabase-js';
import { chromium, type Page } from 'playwright-core';

import { serveStatic } from './static-server.ts';

const root = join(import.meta.dirname, '..', '..');
const outputDir = join(root, 'dist', 'e2e-web');
const port = 8095;
const baseUrl = `http://localhost:${port}`;
const routes = ['/', '/games', '/living-dex', '/storage', '/settings'];
const forbiddenHosts = ['pokeapi.co', 'raw.githubusercontent.com', 'github.com', 'api.github.com'];
const darkBackground = 'rgb(14, 16, 20)';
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
      if (!sprite?.includes('/storage/v1/object/public/sprites/')) {
        failures.push(`${route}: preview sprite is not served from Storage (${sprite})`);
      }
      const shownEmail = await page.getByTestId('account-email').textContent();
      if (shownEmail !== email) failures.push(`${route}: account shows ${shownEmail}`);
    }
    console.log(`checked ${route}`);
  }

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
