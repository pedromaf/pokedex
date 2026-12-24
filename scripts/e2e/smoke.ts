import { execSync } from 'node:child_process';
import { join } from 'node:path';

import { chromium } from 'playwright-core';

import { serveStatic } from './static-server.ts';

const root = join(import.meta.dirname, '..', '..');
const outputDir = join(root, 'dist', 'e2e-web');
const port = 8095;
const routes = ['/', '/games', '/living-dex', '/storage', '/settings'];
const forbiddenHosts = ['pokeapi.co', 'raw.githubusercontent.com', 'github.com', 'api.github.com'];
const darkBackground = 'rgb(14, 16, 20)';

execSync(`npx expo export -p web --output-dir "${outputDir}"`, { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] });
const server = await serveStatic(outputDir, port);
const browser = await chromium.launch({ channel: process.env.E2E_BROWSER_CHANNEL ?? 'msedge', headless: true });
const failures: string[] = [];

try {
  for (const route of routes) {
    const page = await browser.newPage({ viewport: { width: 420, height: 860 } });
    page.on('console', (message) => {
      if (message.type() === 'error') failures.push(`${route}: console error: ${message.text()}`);
    });
    page.on('pageerror', (error) => failures.push(`${route}: page error: ${error.message}`));
    page.on('request', (request) => {
      const host = new URL(request.url()).host;
      if (forbiddenHosts.includes(host)) failures.push(`${route}: request to ${host}`);
    });

    await page.goto(`http://localhost:${port}${route}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);

    const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    if (background !== darkBackground) failures.push(`${route}: body background is ${background}`);

    if (route === '/settings') {
      const sprite = await page.locator('img').first().getAttribute('src');
      if (!sprite?.includes('/storage/v1/object/public/sprites/')) {
        failures.push(`${route}: preview sprite is not served from Storage (${sprite})`);
      }
    }

    await page.close();
    console.log(`checked ${route}`);
  }
} finally {
  await browser.close();
  server.close();
}

if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('web smoke test passed');
