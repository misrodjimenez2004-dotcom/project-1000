import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { newRun } from '../src/run.js';

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']
});

const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const key = slot => 'project1000:v1:slot:' + slot;
const read = (page, slot = 1) => page.evaluate(saveKey => JSON.parse(localStorage.getItem(saveKey))?.run ?? null, key(slot));
const seed = (page, run, slot = 1, version = 2) => page.evaluate(([saveKey, state, version]) => {
  localStorage.setItem(saveKey, JSON.stringify({ version, run: state }));
}, [key(slot), run, version]);
const fresh = newRun();
const settle = page => page.locator('#room canvas').waitFor();
const closeTo = (value, expected, range = 100) => assert.ok(Math.abs(value - expected) < range, `${value} ≈ ${expected}`);
const settings = page => page.getByRole('button', { name: 'Settings', exact: true }).click();
const saveExit = async page => {
  await settings(page);
  await page.getByRole('button', { name: 'Save & Exit' }).click();
};
const catalog = page => page.getByRole('button', { name: 'Shop catalog' });
const redButton = page => page.getByRole('button', { name: 'Red button' });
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
  await catalog(mobile).tap();
  await mobile.getByRole('heading', { name: 'Information Packet' }).waitFor();
  assert.equal(await mobile.getByText('Everything you probably should have known before pressing that button.').count(), 1);
  assert.equal(await mobile.getByText(/nuclear catastrophe/).count(), 0);
  assert.ok(await mobile.getByRole('button', { name: /Buy/ }).isDisabled());
  await mobile.getByRole('button', { name: 'Button Upgrades' }).tap();
  assert.ok(await mobile.getByRole('button', { name: /Buy/ }).isDisabled());
  assert.equal(await mobile.getByText('Improved Contact').count(), 0);
  await mobile.getByRole('button', { name: 'Close shop' }).tap();

  const target = await redButton(mobile).boundingBox();
  const x = Math.round(target.x + target.width / 2);
  const y = Math.round(target.y + target.height / 2);
  for (let i = 0; i < 20; i++) await mobile.touchscreen.tap(x, y);
  assert.equal((await read(mobile)).cents, 20);
  assert.equal((await read(mobile)).days, 980);
  assert.equal(await mobile.evaluate(() => visualViewport.scale), 1);
  const client = await mobile.context().newCDPSession(mobile);
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await new Promise(resolve => setTimeout(resolve, 850));
  assert.equal((await read(mobile)).cents, 20, 'holding does not repeat');
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  assert.ok((await read(mobile)).cents <= 21, 'release adds at most one press');
  assert.equal(await mobile.evaluate(() => getSelection().toString()), '');
  assert.equal(await redButton(mobile).evaluate(element =>
    element.dispatchEvent(new Event('contextmenu', { bubbles: true, cancelable: true }))), false);

  const beforePurchases = await read(mobile);
  await catalog(mobile).tap();
  await mobile.getByRole('button', { name: 'Buy · $0.10' }).tap();
  assert.equal((await read(mobile)).packetOwned, true);
  assert.equal((await read(mobile)).cents, beforePurchases.cents - 10);
  await mobile.getByRole('button', { name: 'Read packet' }).tap();
  await mobile.getByRole('heading', { name: 'NOTICE OF IMPENDING ANNIHILATION' }).waitFor();
  assert.ok(await mobile.getByText(/purchase evacuation/).isVisible());
  await mobile.getByRole('button', { name: 'Close Information Packet' }).tap();
  await catalog(mobile).tap();
  await mobile.getByRole('button', { name: 'Button Upgrades' }).tap();
  await mobile.getByRole('button', { name: 'Buy · $0.10' }).tap();
  assert.equal((await read(mobile)).upgradeLevel, 1);
  assert.equal((await read(mobile)).payout, 2);
  assert.equal((await read(mobile)).cents, beforePurchases.cents - 20);
  assert.equal((await read(mobile)).days, beforePurchases.days);
  await mobile.getByRole('heading', { name: 'Improved Contact' }).waitFor();
  assert.equal(await mobile.getByText('Reinforced Circuit').count(), 0);
  assert.ok(await mobile.getByRole('button', { name: 'Buy · $0.50' }).isDisabled());
  if (process.env.SCREENSHOT_DIR) await mobile.screenshot({ path: process.env.SCREENSHOT_DIR + '/project1000-shop.png' });
  await mobile.getByRole('button', { name: 'Close shop' }).tap();
  await redButton(mobile).tap();
  assert.equal((await read(mobile)).cents, beforePurchases.cents - 18);
  await settings(mobile);
  await mobile.getByRole('button', { name: 'Save Game' }).tap();
  await mobile.getByText('Game saved').waitFor();
  await mobile.getByRole('button', { name: 'Resume' }).tap();
  await mobile.reload();
  await settle(mobile);
  await start(mobile);
  await mobile.getByRole('button', { name: 'Read Information Packet' }).tap();
  await mobile.getByRole('heading', { name: 'NOTICE OF IMPENDING ANNIHILATION' }).waitFor();
  await mobile.getByRole('button', { name: 'Close Information Packet' }).tap();
  if (process.env.SCREENSHOT_DIR) await mobile.screenshot({ path: process.env.SCREENSHOT_DIR + '/project1000-mobile.png' });
  for (const [width, height] of [[320, 568], [390, 844], [430, 932], [844, 390], [1024, 768]]) {
    await mobile.setViewportSize({ width, height });
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth), width);
    const viewport = await mobile.locator('.stage').boundingBox();
    assert.deepEqual(viewport, { x: 0, y: 0, width, height });
    assert.equal(await mobile.locator('.masthead').isVisible(), false);
    assert.equal(await mobile.locator('footer').isVisible(), false);
    for (const control of [redButton(mobile), catalog(mobile), mobile.locator('#packet-button'), mobile.locator('#settings-button')]) {
      const box = await control.boundingBox();
      assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height);
    }
  }
  await mobile.setViewportSize({ width: 700, height: 300 });
  await mobile.getByRole('button', { name: 'Read Information Packet' }).tap();
  const scroll = await mobile.locator('#packet').evaluate(dialog => {
    dialog.scrollTop = dialog.scrollHeight;
    return dialog.scrollTop;
  });
  assert.ok(scroll > 0, 'the document still scrolls at a short landscape viewport');
  await mobile.getByRole('button', { name: 'Close Information Packet' }).tap();
  await saveExit(mobile);
  await start(mobile, 2);
  assert.equal(await mobile.getByRole('button', { name: 'Read Information Packet' }).count(), 0);
  assert.deepEqual(await read(mobile, 2), fresh);
  await saveExit(mobile);

  const legacy = { cents: 82, days: 720, remainder: 13_200, playMs: 193_200 };
  await page.getByRole('button', { name: /Return to menu/ }).click();
  await seed(page, legacy, 1, 1);
  await page.reload();
  await settle(page);
  await start(page);
  await settings(page);
  await page.getByRole('button', { name: 'Save Game' }).click();
  const migrated = await read(page);
  assert.equal(migrated.cents, 82);
  assert.equal(migrated.days, 720);
  assert.equal(migrated.packetOwned, false);
  assert.equal(migrated.payout, 1);
  closeTo(migrated.remainder, legacy.remainder, 200);
  closeTo(migrated.playMs, legacy.playMs, 200);
  assert.equal(await page.evaluate(saveKey => JSON.parse(localStorage.getItem(saveKey)).version, key(1)), 2);
  await page.getByRole('button', { name: 'Save & Exit' }).click();

  for (const panel of ['shop', 'packet', 'settings']) {
    await seed(page, { ...fresh, cents: 10, days: 1, packetOwned: panel === 'packet', remainder: 58_000 });
    await page.reload();
    await settle(page);
    await start(page);
    if (panel === 'shop') await catalog(page).click();
    if (panel === 'packet') await page.locator('#packet-button').click();
    if (panel === 'settings') await settings(page);
    assert.equal(await page.locator('#' + panel).isVisible(), true);
    await page.clock.runFor(2100);
    await page.getByRole('heading', { name: 'Game over' }).waitFor();
    assert.equal(await page.locator('#' + panel).isVisible(), false);
    await page.locator('#room-button').evaluate(button => button.click());
    assert.equal((await read(page)).cents, 10);
    await page.getByRole('button', { name: /Return to menu/ }).click();
  }
  assert.deepEqual(errors, []);
  console.log('Chromium desktop and mobile checks passed.');
} finally {
  await browser.close();
}
