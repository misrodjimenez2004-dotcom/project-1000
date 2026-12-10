import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox']
});
const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const origin = new URL(base).origin;

try {
  const context = await browser.newContext({ isMobile: true, hasTouch: true, reducedMotion:'reduce', viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(base);
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
  const manifest = await page.evaluate(async () => (await fetch('/manifest.webmanifest')).json());
  assert.equal(manifest.name, 'THE BUTTON');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');
  for (const icon of manifest.icons) {
    const size = await page.evaluate(async url => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return `${image.naturalWidth}x${image.naturalHeight}`;
    }, icon.src);
    assert.equal(size, icon.sizes);
  }
  const keys = () => page.evaluate(() => caches.keys());
  const [initialCache] = await keys();
  assert.match(initialCache, /^project1000-shell-/);
  await page.getByRole('button', { name: 'Play', exact: true }).tap();
  await page.getByRole('button', { name: 'New run' }).first().tap();
  await page.getByRole('button', { name: 'Red button' }).tap();

  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Play', exact:true }).tap();
  await page.getByText(/\$0.01 · 999 days/).waitFor();
  await page.getByRole('button', { name: 'Continue' }).tap();
  await page.getByRole('button', { name: 'Red button' }).tap();
  await context.setOffline(false);

  // Replace the next worker script at the network layer to simulate a new build.
  // Service worker script requests bypass Playwright routing, so use a real server for this check.
  if (process.env.TEST_UPDATE === '1') {
    await fetch(origin + '/__test_release', { method: 'POST' });
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      await registration.update();
    });
    await page.waitForFunction(async first => {
      const activeCaches = await caches.keys();
      return activeCaches.length === 1 && !activeCaches.includes(first);
    }, initialCache);
    await page.reload();
    assert.equal(await page.locator('html').getAttribute('data-test-release'), '2');
    await page.getByRole('button', { name: 'Play', exact:true }).tap();
    await page.getByText(/\$0.02 · 998 days/).waitFor();
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    assert.equal(await page.locator('html').getAttribute('data-test-release'), '2');
    await page.getByRole('button', { name: 'Play', exact:true }).tap();
    await page.getByText(/\$0.02 · 998 days/).waitFor();
  }
  console.log('PWA manifest, icons, offline shell, and save persistence passed.');
} finally {
  await browser.close();
}
