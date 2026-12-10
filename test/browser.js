import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']
});

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const key = slot => 'project1000:v1:slot:' + slot;
const read = (page, slot = 1) => page.evaluate(saveKey => JSON.parse(localStorage.getItem(saveKey))?.run ?? null, key(slot));
const seed = (page, run, slot = 1) => page.evaluate(([saveKey, state]) => {
  localStorage.setItem(saveKey, JSON.stringify({ version: 1, run: state }));
}, [key(slot), run]);
const fresh = { cents: 0, days: 1000, remainder: 0, playMs: 0 };
const settle = page => page.locator('#room canvas').waitFor();
const closeTo = (value, expected, range = 100) => assert.ok(Math.abs(value - expected) < range, `${value} ≈ ${expected}`);
const saveExit = page => page.getByRole('button', { name: /Save & Exit/ }).click();
const start = (page, slot = 1) => page.locator('.slot').nth(slot - 1).getByRole('button', { name: /New run|Continue/ }).click();

try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 820 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    window.clickSounds = 0;
    const startSound = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.clickSounds++;
      return startSound.apply(this, args);
    };
  });
  await page.goto(base);
  await settle(page);
  await page.clock.install();
  assert.equal(await page.getByRole('button', { name: 'New run' }).count(), 3);
  if (process.env.SCREENSHOT_DIR) await page.screenshot({ path: process.env.SCREENSHOT_DIR + '/project1000-menu.png' });
  await start(page);
  assert.deepEqual(await read(page), fresh);

  const centerPixel = () => page.locator('#room canvas').evaluate(canvas =>
    Array.from(canvas.getContext('2d').getImageData(240, 271, 1, 1).data));
  const released = await centerPixel();
  await page.getByRole('button', { name: 'Red button' }).click();
  assert.equal((await read(page)).cents, 1);
  assert.equal((await read(page)).days, 999);
  assert.equal(await page.locator('#room').getAttribute('aria-label'), '999 days, $0.01');
  assert.equal(await page.evaluate(() => window.clickSounds), 1);
  await page.clock.runFor(35);
  assert.notDeepEqual(await centerPixel(), released);
  await page.clock.runFor(180);
  assert.deepEqual(await centerPixel(), released);

  await page.clock.runFor(5100);
  assert.ok((await read(page)).playMs >= 5000, 'idle progress autosaves');
  await saveExit(page);
  const saved = await read(page);
  assert.match(await page.locator('.slot').first().innerText(), /\$0\.01 · 999 days · 00:00:05/);
  await page.reload();
  await settle(page);
  assert.deepEqual(await read(page), saved);
  await start(page);
  await page.clock.runFor(60_200 - saved.remainder);
  assert.equal((await read(page)).days, 998);
  closeTo((await read(page)).remainder, 0);
  await saveExit(page);
  const afterDay = await read(page);
  closeTo(afterDay.remainder, 200, 180);

  await start(page);
  await page.clock.runFor(1200);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const hidden = await read(page);
  await page.clock.fastForward(125_000);
  assert.deepEqual(await read(page), hidden);
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.runFor(1100);
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  const pageHidden = await read(page);
  closeTo(pageHidden.playMs - hidden.playMs, 1100, 200);
  await page.clock.fastForward(125_000);
  assert.deepEqual(await read(page), pageHidden);
  await page.reload();
  await settle(page);
  assert.deepEqual(await read(page), pageHidden);
  await start(page, 2);
  await page.clock.runFor(700);
  await saveExit(page);
  assert.deepEqual(await read(page), pageHidden);
  closeTo((await read(page, 2)).playMs, 700, 200);
  await page.getByRole('button', { name: 'Delete save in slot 1' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  assert.deepEqual(await read(page), pageHidden);
  await page.getByRole('button', { name: 'Delete save in slot 1' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete save' }).click();
  await page.clock.runFor(50);
  await page.locator('.slot').first().getByRole('button', { name: 'New run' }).waitFor();
  assert.equal(await read(page), null);
  assert.equal((await read(page, 2)).days, 1000);

  await seed(page, { ...fresh, days: 1 }, 3);
  await page.reload();
  await settle(page);
  await start(page, 3);
  await page.getByRole('button', { name: 'Red button' }).click();
  await page.getByRole('heading', { name: 'Game over' }).waitFor();
  assert.equal((await read(page, 3)).cents, 1);
  assert.equal((await read(page, 3)).days, 0);
  await page.getByRole('button', { name: /Return to menu/ }).click();
  await start(page, 3);
  await page.getByRole('heading', { name: 'Game over' }).waitFor();

  await page.getByRole('button', { name: /Return to menu/ }).click();
  await seed(page, { ...fresh, days: 1, remainder: 59_850 }, 3);
  await page.reload();
  await settle(page);
  await start(page, 3);
  await page.clock.runFor(250);
  await page.getByRole('heading', { name: 'Game over' }).waitFor();
  assert.equal((await read(page, 3)).cents, 0);
  assert.deepEqual(errors, []);

  const mobile = await browser.newPage({
    viewport: { width: 360, height: 760 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2
  });
  await mobile.goto(base);
  await settle(mobile);
  await mobile.locator('.slot').first().getByRole('button', { name: 'New run' }).tap();
  await mobile.getByRole('button', { name: 'Red button' }).tap();
  assert.equal((await read(mobile)).cents, 1);
  assert.equal((await read(mobile)).days, 999);
  assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth), 360);
  if (process.env.SCREENSHOT_DIR) await mobile.screenshot({ path: process.env.SCREENSHOT_DIR + '/project1000-mobile.png' });
  await saveExit(mobile);
  for (const width of [320, 390, 768, 1024]) {
    await page.setViewportSize({ width, height: 800 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }
  console.log('Chromium desktop and mobile checks passed.');
} finally {
  await browser.close();
}
