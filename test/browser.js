import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { newRun } from '../src/run.js';
import { BUSINESSES } from '../src/business.js';

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required']
});
const base = process.env.TEST_URL || 'http://127.0.0.1:3000/';
const key = slot => 'project1000:v1:slot:' + slot;
const read = (page, slot = 1) => page.evaluate(saveKey => JSON.parse(localStorage.getItem(saveKey)), key(slot));
const run = async (page, slot = 1) => (await read(page, slot))?.run;
const seed = (page, value, slot = 1, version = 3) => page.evaluate(([saveKey, state, version]) => {
  localStorage.setItem(saveKey, JSON.stringify({ version, run: state }));
}, [key(slot), value, version]);
const slot = (page, index = 1) => page.locator('.slot').nth(index - 1);
const start = (page, index = 1) => slot(page, index).getByRole('button', { name: /New run|Continue/ }).click();
const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
const openPhone = page => button(page, 'Smartphone').click();
const home = page => button(page, 'Phone home').click();
const red = page => button(page, 'Red button');
const phone = page => page.locator('#phone');
const closePhone = async page => {
  await button(page, 'Put phone down').click();
  await phone(page).waitFor({ state: 'hidden' });
};
const openApp = (page, name) => button(page, name).click();
const saveExit = async page => {
  await button(page, 'Settings').click();
  await button(page, 'Save & Exit').click();
};
const canvas = page => page.locator('#room canvas');
const load = async page => {
  await page.goto(base);
  await canvas(page).waitFor();
};
const reload = async page => {
  await page.reload();
  await canvas(page).waitFor();
};
const near = (value, expected, tolerance = 140) => assert.ok(Math.abs(value - expected) < tolerance, `${value} ≈ ${expected}`);
const screenshot = (page, name) => process.env.SCREENSHOT_DIR ?
  page.screenshot({ path: process.env.SCREENSHOT_DIR + '/project1000-' + name + '.png' }) : undefined;
const errors = [];
const watch = page => page.on('pageerror', error => errors.push(error.message));

try {
  const desktop = await browser.newPage({ viewport: { width: 1366, height: 820 } });
  watch(desktop);
  await desktop.addInitScript(() => {
    window.clickSounds = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.clickSounds++;
      return start.apply(this, args);
    };
  });
  await load(desktop);
  await desktop.clock.install();
  assert.equal(await desktop.getByRole('button', { name: 'New run' }).count(), 3);
  await start(desktop);
  assert.deepEqual(await run(desktop), newRun());
  const centerPixel = () => canvas(desktop).evaluate(surface =>
    Array.from(surface.getContext('2d').getImageData(240, 271, 1, 1).data));
  const released = await centerPixel();
  await red(desktop).click();
  assert.equal((await run(desktop)).balance, 10_000);
  assert.equal((await run(desktop)).days, 999);
  assert.equal(await desktop.evaluate(() => window.clickSounds), 1);
  await desktop.clock.runFor(32);
  assert.notDeepEqual(await centerPixel(), released);
  await desktop.clock.runFor(170);
  assert.deepEqual(await centerPixel(), released);
  await desktop.clock.runFor(5100);
  assert.ok((await run(desktop)).playMs >= 5000);
  await saveExit(desktop);
  const saved = await run(desktop);
  await reload(desktop);
  assert.deepEqual(await run(desktop), saved);
  await start(desktop);
  await desktop.clock.runFor(60_250 - saved.remainder);
  assert.equal((await run(desktop)).days, 998);
  await saveExit(desktop);
  near((await run(desktop)).remainder, 250, 220);

  const old = { cents: 82, days: 720, remainder: 13_200, playMs: 193_200 };
  await seed(desktop, old, 2, 1);
  await seed(desktop, { ...old, packetOwned: true, upgradeLevel: 1, payout: 2 }, 3, 2);
  await reload(desktop);
  await start(desktop, 2);
  await saveExit(desktop);
  const first = await run(desktop, 2);
  assert.equal(first.balance, 820_000);
  assert.equal(first.days, 720);
  near(first.remainder, old.remainder);
  near(first.playMs, old.playMs);
  assert.equal((await read(desktop, 2)).version, 3);
  await start(desktop, 3);
  assert.equal(await button(desktop, 'Read Information Packet').count(), 1);
  await red(desktop).click();
  assert.equal((await run(desktop, 3)).balance, 840_000);
  assert.equal((await run(desktop, 3)).days, 719);
  assert.equal((await run(desktop, 3)).upgradeLevel, 1);
  await saveExit(desktop);

  await button(desktop, 'Delete save in slot 2').click();
  await button(desktop, 'Cancel').click();
  assert.deepEqual(await run(desktop, 2), first);
  await button(desktop, 'Delete save in slot 2').click();
  await button(desktop, 'Delete save').click();
  await desktop.clock.runFor(60);
  await slot(desktop, 2).getByRole('button', { name: 'New run' }).waitFor();
  assert.equal(await read(desktop, 2), null);

  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2
  });
  let mobile = await mobileContext.newPage();
  watch(mobile);
  await load(mobile);
  await start(mobile);
  for (const [width, height] of [[320, 568], [390, 844], [430, 932], [844, 390]]) {
    await mobile.setViewportSize({ width, height });
    assert.deepEqual(await mobile.locator('.stage').boundingBox(), { x: 0, y: 0, width, height });
    assert.equal(await mobile.locator('.masthead').isVisible(), false);
    const phoneTarget = await button(mobile, 'Smartphone').boundingBox();
    assert.ok(phoneTarget.x > 0 && phoneTarget.x + phoneTarget.width <= width);
    await openPhone(mobile);
    await phone(mobile).waitFor();
    const phoneBox = await phone(mobile).boundingBox();
    assert.ok(phoneBox.width < width && phoneBox.height < height);
    const icons = mobile.locator('.phone-launcher img');
    assert.deepEqual(await mobile.locator('.launch-app').allTextContents(), ['Buy It', 'Side Hustle', 'Stocks']);
    assert.equal(await icons.evaluateAll(items => new Set(items.map(image => image.src)).size), 3);
    assert.ok(await mobile.evaluate(async () => {
      await document.fonts.ready;
      return document.fonts.check('14px "Chamber Pixel"');
    }));
    await closePhone(mobile);
  }
  await mobile.setViewportSize({ width: 390, height: 844 });
  await openPhone(mobile);
  await screenshot(mobile, 'phone');
  await openApp(mobile, 'Stocks');
  await mobile.getByRole('heading', { name: 'Coming Soon' }).waitFor();
  await home(mobile);
  await openApp(mobile, 'Side Hustle');
  assert.equal(await mobile.locator('.phone-card').count(), 1);
  assert.ok(await button(mobile, /Purchase/).isDisabled());
  await home(mobile);
  await openApp(mobile, 'Buy It');
  assert.equal(await mobile.locator('.phone-card').count(), 2);
  assert.equal(await mobile.getByText(/nuclear catastrophe/).count(), 0);
  assert.equal(await mobile.getByText('Improved Contact').count(), 0);
  assert.ok((await mobile.getByRole('button', { name: /Order ·/ }).all()).length === 2);
  for (const order of await mobile.getByRole('button', { name: /Order ·/ }).all()) assert.ok(await order.isDisabled());
  await closePhone(mobile);

  const touch = await red(mobile).boundingBox();
  const x = Math.round(touch.x + touch.width / 2);
  const y = Math.round(touch.y + touch.height / 2);
  for (let i = 0; i < 20; i++) await mobile.touchscreen.tap(x, y);
  assert.equal((await run(mobile)).balance, 200_000);
  assert.equal((await run(mobile)).days, 980);
  assert.equal(await mobile.evaluate(() => visualViewport.scale), 1);
  const cdp = await mobile.context().newCDPSession(mobile);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await new Promise(resolve => setTimeout(resolve, 800));
  assert.equal((await run(mobile)).balance, 200_000, 'holding must not repeat');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const afterHold = await run(mobile);
  assert.ok(afterHold.balance <= 210_000);
  assert.equal(await mobile.evaluate(() => getSelection().toString()), '');
  assert.equal(await red(mobile).evaluate(node =>
    node.dispatchEvent(new Event('contextmenu', { bubbles: true, cancelable: true }))), false);

  await openPhone(mobile);
  await openApp(mobile, 'Buy It');
  const packetOrder = mobile.locator('.phone-card').filter({ hasText: 'Information Packet' });
  const upgradeOrder = mobile.locator('.phone-card').filter({ hasText: 'Copper Wiring' });
  await packetOrder.getByRole('button', { name: /Order/ }).tap();
  await packetOrder.getByText('Delivered · On desk').waitFor();
  assert.equal(await packetOrder.getByRole('button').count(), 0);
  await upgradeOrder.getByRole('button', { name: /Order/ }).tap();
  await upgradeOrder.getByText('Delivered · On desk').waitFor();
  assert.equal(await upgradeOrder.getByRole('button').count(), 0);
  const ordered = await run(mobile);
  assert.equal(ordered.balance, afterHold.balance - 200_000);
  assert.equal(ordered.days, afterHold.days);
  assert.equal(ordered.payout, 1);
  assert.equal(ordered.packetOwned, false);
  assert.deepEqual(ordered.deliveries.map(order => order.opened), [false, false]);
  await screenshot(mobile, 'buy-it');

  // Close the page with the phone open, then resume the two persisted parcels.
  await mobile.close();
  mobile = await mobileContext.newPage();
  watch(mobile);
  await load(mobile);
  await start(mobile);
  await button(mobile, 'Packages').tap();
  await mobile.getByRole('heading', { name: 'Information Packet' }).waitFor();
  assert.equal((await run(mobile)).deliveries[0].opened, true);
  assert.equal((await run(mobile)).packetOwned, false);
  await reload(mobile);
  await start(mobile);
  await button(mobile, 'Packages').tap();
  await button(mobile, 'Collect packet').tap();
  assert.equal((await run(mobile)).packetOwned, true);
  await button(mobile, 'Read Information Packet').tap();
  await mobile.getByRole('heading', { name: 'NOTICE OF IMPENDING ANNIHILATION' }).waitFor();
  await button(mobile, 'Close Information Packet').tap();
  await button(mobile, 'Package').tap();
  await mobile.getByRole('heading', { name: 'Copper Wiring' }).waitFor();
  assert.equal((await run(mobile)).payout, 1);
  await screenshot(mobile, 'parcel');
  await button(mobile, 'Install upgrade').tap();
  const installed = await run(mobile);
  assert.equal(installed.payout, 2);
  assert.equal(installed.balance, ordered.balance);
  assert.deepEqual(installed.deliveries, []);
  await red(mobile).tap();
  assert.equal((await run(mobile)).balance, installed.balance + 20_000);
  await screenshot(mobile, 'room');
  await saveExit(mobile);

  const funded = { ...newRun(), balance: 4_000_000, lifetime: 4_000_000 };
  funded.businessUnlocked[1] = true;
  await seed(desktop, funded, 2);
  await reload(desktop);
  await start(desktop, 2);
  await openPhone(desktop);
  await openApp(desktop, 'Side Hustle');
  assert.equal(await desktop.locator('.phone-card').count(), 2);
  assert.equal(await desktop.getByText('Vending Machine').count(), 0);
  await button(desktop, 'Purchase · $1.00').click();
  assert.equal((await run(desktop, 2)).businessLevels[0], 1);
  assert.equal((await run(desktop, 2)).balance, 3_000_000);
  await desktop.getByText('$0.001/s total').waitFor();
  await desktop.clock.runFor(5300);
  const earned = await run(desktop, 2);
  assert.ok(earned.balance > 3_004_900 && earned.balance < 3_005_400);
  assert.equal(earned.days, 1000);
  await button(desktop, 'Upgrade · $1.80').click();
  assert.equal((await run(desktop, 2)).businessLevels[0], 2);
  await desktop.getByText('$0.0015/s total').waitFor();
  await desktop.getByText('Gumball Machine').waitFor();
  await screenshot(desktop, 'side-hustle');
  await desktop.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const paused = await run(desktop, 2);
  await desktop.clock.fastForward(125_000);
  assert.deepEqual(await run(desktop, 2), paused);
  await desktop.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await closePhone(desktop);
  await button(desktop, 'Settings').click();
  await desktop.clock.runFor(3100);
  await button(desktop, 'Save Game').click();
  const resumed = await run(desktop, 2);
  assert.ok(resumed.balance >= paused.balance + 4600);
  assert.equal(resumed.days, paused.days);
  await button(desktop, 'Save & Exit').click();
  const menuState = await run(desktop, 2);
  await desktop.clock.runFor(6200);
  assert.deepEqual(await run(desktop, 2), menuState);
  await reload(desktop);
  assert.equal((await run(desktop, 2)).businessLevels[0], 2);

  const fullList = { ...newRun(), balance: 600_000_000_000, lifetime: 600_000_000_000 };
  fullList.businessUnlocked.fill(true);
  fullList.businessLevels[0] = 10;
  await seed(mobile, fullList, 3);
  await reload(mobile);
  await start(mobile, 3);
  await openPhone(mobile);
  await openApp(mobile, 'Side Hustle');
  assert.deepEqual(await mobile.locator('.phone-card h3').allTextContents(), BUSINESSES.map(business => business.name));
  assert.equal(await mobile.locator('.product-sprite').evaluateAll(images => new Set(images.map(image => image.src)).size), 8);
  assert.ok(await mobile.getByText('Maximum level').isVisible());
  const content = mobile.locator('#phone-content');
  assert.ok(await content.evaluate(node => node.scrollHeight > node.clientHeight));
  const finalBusiness = mobile.locator('.phone-card').last();
  await finalBusiness.getByRole('button', { name: 'Purchase · $350,000.00' }).tap();
  assert.equal((await run(mobile, 3)).businessLevels[7], 1);
  assert.ok(await finalBusiness.getByText('Owned · Level 1').isVisible());
  await closePhone(mobile);
  await saveExit(mobile);

  for (const panel of ['phone', 'settings', 'packet', 'delivery']) {
    const nearEnd = { ...newRun(), balance: 500_000, lifetime: 600_000, days: 1, remainder: 58_650, packetOwned: panel === 'packet' };
    if (panel === 'delivery') nearEnd.deliveries = [{ type: 'upgrade', level: 0, opened: false }];
    await seed(desktop, nearEnd);
    await reload(desktop);
    await start(desktop);
    if (panel === 'phone') { await openPhone(desktop); await openApp(desktop, 'Buy It'); }
    if (panel === 'settings') await button(desktop, 'Settings').click();
    if (panel === 'packet') await button(desktop, 'Read Information Packet').click();
    if (panel === 'delivery') await button(desktop, 'Package').click();
    assert.equal(await desktop.locator('#' + panel).isVisible(), true);
    await desktop.clock.runFor(1450);
    await desktop.getByRole('heading', { name: 'Game over' }).waitFor();
    assert.equal(await desktop.locator('#' + panel).isVisible(), false);
    await desktop.locator('#room-button').evaluate(node => node.click());
    await desktop.locator('#parcel-collect').evaluate(node => node.click());
    assert.equal((await run(desktop)).balance, 500_000);
    assert.equal((await run(desktop)).upgradeLevel, 0);
    await button(desktop, /Return to menu/).click();
  }
  assert.deepEqual(errors, []);
  console.log('Phase 3 desktop and mobile gameplay checks passed.');
} finally {
  await browser.close();
}
