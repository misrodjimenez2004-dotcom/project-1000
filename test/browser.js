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
const run = async (page, slot = 1) => {
  const value = (await read(page, slot))?.run;
  return value && { ...value, balance: Number(value.balance), lifetime: Number(value.lifetime) };
};
const seed = (page, value, slot = 1, version = 5) => page.evaluate(([saveKey, state, version]) => {
  if (version >= 4) {
    state.balance = String(state.balance);
    state.lifetime = String(state.lifetime);
  }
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
const enterMenu = async page => {
  await button(page, 'Play').click();
  await canvas(page).waitFor();
};
const load = async page => {
  await page.goto(base);
  await enterMenu(page);
};
const reload = async page => {
  await page.reload();
  await enterMenu(page);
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
  await desktop.goto(base);
  await desktop.locator('#studio').waitFor();
  assert.equal(await desktop.locator('#studio').textContent(), 'TIRANICAL GAMES');
  await desktop.getByRole('heading', { name:'THE BUTTON' }).waitFor();
  assert.ok(await desktop.getByText('an incremental game about a button').isVisible());
  const titlePixels = await desktop.locator('#title-art').evaluate(canvas => {
    const context = canvas.getContext('2d');
    return [...context.getImageData(318,270,1,1).data];
  });
  assert.ok(titlePixels[0] > titlePixels[1] * 1.4, 'the distant red button is drawn');
  await button(desktop,'Settings').click();
  await desktop.getByLabel('Ambience').evaluate(input => {
    input.value = '25';
    input.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await button(desktop,'Done').click();
  await screenshot(desktop,'title');
  await enterMenu(desktop);
  await desktop.emulateMedia({ reducedMotion:'reduce' });
  await desktop.clock.install();
  assert.equal(await desktop.getByRole('button', { name: 'New run' }).count(), 3);
  await start(desktop);
  assert.deepEqual(await run(desktop), { ...newRun(), balance: 0, lifetime: 0 });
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
  assert.equal((await read(desktop, 2)).version, 5);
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
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, reducedMotion: 'reduce'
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
  await mobile.getByRole('heading', { name: 'Stocks' }).waitFor();
  for (const ticker of ['EVE','TTN','NUK','BLK']) await button(mobile,ticker).tap();
  assert.ok(await mobile.getByText('Extreme volatility').isVisible());
  assert.ok(await button(mobile,'Buy').isDisabled());
  await screenshot(mobile,'stocks');
  await home(mobile);
  await openApp(mobile, 'Side Hustle');
  assert.equal(await mobile.locator('.phone-card').count(), 8);
  assert.equal(await mobile.getByRole('button', { name: 'Insufficient funds' }).count(), 8);
  await home(mobile);
  await openApp(mobile, 'Buy It');
  assert.equal(await mobile.locator('.phone-card').count(), 25);
  assert.equal(await mobile.getByText(/nuclear catastrophe/).count(), 0);
  assert.equal(await mobile.getByText('Improved Contact').count(), 1);
  assert.equal(await mobile.getByText('Previous upgrade required').count(), 23);
  assert.equal(await mobile.getByRole('button', { name: 'Insufficient funds' }).count(), 2);
  assert.equal(await mobile.locator('.product-sprite').evaluateAll(images => new Set(images.map(image => image.src)).size), 25);
  await button(mobile, 'Packs').tap();
  await mobile.getByRole('heading', { name: 'Coming Soon' }).waitFor();
  await button(mobile, 'Scratch-Offs').tap();
  assert.equal(await mobile.locator('.phone-card').count(), 6);
  assert.equal(await mobile.getByText('Doomsday Millions').count(), 1);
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
  await packetOrder.getByText('Ordered · On desk').waitFor();
  assert.equal(await packetOrder.getByRole('button').count(), 0);
  await upgradeOrder.getByRole('button', { name: /Order/ }).tap();
  await upgradeOrder.getByText('Ordered · On desk').waitFor();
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
  await seed(desktop, funded, 2);
  await reload(desktop);
  await start(desktop, 2);
  await openPhone(desktop);
  await openApp(desktop, 'Side Hustle');
  assert.equal(await desktop.locator('.phone-card').count(), 8);
  assert.equal(await desktop.getByText('Vending Machine').count(), 1);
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
  fullList.businessLevels[0] = 10;
  await seed(mobile, fullList, 3);
  await reload(mobile);
  await start(mobile, 3);
  await openPhone(mobile);
  await openApp(mobile, 'Side Hustle');
  assert.deepEqual(await mobile.locator('.phone-card h3').allTextContents(), BUSINESSES.map(business => business.name));
  assert.equal(await mobile.locator('.product-sprite').evaluateAll(images => new Set(images.map(image => image.src)).size), 8);
  assert.ok(await mobile.getByText('Maximum level reached').isVisible());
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
  const ticketContext = await browser.newContext({
    viewport: { width: 375, height: 760 }, isMobile: true, hasTouch: true, reducedMotion:'reduce'
  });
  const ticketPage = await ticketContext.newPage();
  watch(ticketPage);
  // Exercise the paid order path with a deterministic winning draw.
  await ticketPage.addInitScript(() => {
    const original = Crypto.prototype.getRandomValues;
    Crypto.prototype.getRandomValues = function (values) {
      if (values instanceof Uint32Array && values.length === 1) { values[0] = window.testRoll ?? 9_999; return values; }
      return original.call(this, values);
    };
  });
  await load(ticketPage);
  const funds = { ...newRun(), balance: 5_000_000, lifetime: 5_000_000 };
  await seed(ticketPage, funds);
  await reload(ticketPage);
  await start(ticketPage);
  const cityPixel = () => canvas(ticketPage).evaluate(element =>
    [...element.getContext('2d').getImageData(94, 150, 1, 1).data]);
  const morning = await cityPixel();
  await ticketPage.clock.install();
  await openPhone(ticketPage);
  await openApp(ticketPage, 'Buy It');
  await ticketPage.clock.runFor(32_000);
  assert.notDeepEqual(await cityPixel(), morning, 'the city moves while the phone is open');
  assert.equal((await run(ticketPage)).days, 1000);
  await button(ticketPage, 'Scratch-Offs').tap();
  const lucky = ticketPage.locator('.phone-card').filter({ hasText: 'Lucky Penny' });
  await lucky.getByText('Prize legend & odds').tap();
  assert.ok(await lucky.getByText('0.08%').isVisible());
  await lucky.getByRole('button', { name: 'Buy · $0.50' }).tap();
  const paid = await run(ticketPage);
  assert.equal(paid.balance, 4_500_000);
  assert.equal(paid.tickets[0].prize, 1000);
  assert.equal(paid.deliveries.length,0);
  await ticketPage.locator('#scratch').waitFor();
  assert.equal(await ticketPage.locator('#ticket-collect').isVisible(),false);
  await screenshot(ticketPage, 'scratch');
  const coat = ticketPage.locator('.scratch-coat');
  const touchClient = await ticketContext.newCDPSession(ticketPage);
  const drawStroke = async (x1, y1, x2, y2) => {
    const bounds = await coat.boundingBox();
    const point = (x, y) => [{ x: Math.round(bounds.x + x / 336 * bounds.width), y: Math.round(bounds.y + y / 146 * bounds.height) }];
    await touchClient.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(x1, y1) });
    await touchClient.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(x2, y2) });
    await touchClient.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  await drawStroke(26, 25, 85, 25);
  const partial = await run(ticketPage);
  assert.match(partial.tickets[0].mask, /[1-9a-f]/);
  assert.equal(partial.tickets[0].complete, false);
  const scratchAlpha = () => coat.evaluate(node => {
    const scale=node.width/336;
    const context=node.getContext('2d');
    return [context.getImageData(35*scale,25*scale,1,1).data[3],context.getImageData(155*scale,24*scale,1,1).data[3]];
  });
  assert.deepEqual(await scratchAlpha(), [0, 255]);
  await button(ticketPage, 'Save & Exit').tap();
  await start(ticketPage);
  await ticketPage.locator('#scratch').waitFor();
  await reload(ticketPage);
  await start(ticketPage);
  await ticketPage.locator('#scratch').waitFor();
  assert.deepEqual(await scratchAlpha(), [0, 255]);
  assert.equal((await run(ticketPage)).tickets[0].mask, partial.tickets[0].mask);
  for (const x of [12,124,236]) for (const y of [20,36,52,61,90,106,122,131]) {
    if (x===236 && y>=90) continue;
    await drawStroke(x+7,y,x+81,y);
  }
  assert.equal(await ticketPage.locator('#ticket-collect').isVisible(),false);
  const box = await coat.boundingBox();
  for (const y of [90,106,122,131]) {
    const row = box.y + y / 146 * box.height;
    await ticketPage.mouse.move(box.x + 243 / 336 * box.width,row);
    await ticketPage.mouse.down();
    await ticketPage.mouse.move(box.x + 317 / 336 * box.width,row,{steps:3});
    await ticketPage.mouse.up();
  }
  await ticketPage.getByText(/Won \$10\.00/).waitFor();
  assert.equal((await run(ticketPage)).balance,paid.balance);
  await reload(ticketPage);
  await start(ticketPage);
  await button(ticketPage,'Collect $10.00').tap();
  const won = await run(ticketPage);
  assert.equal(won.balance,14_500_000);
  assert.deepEqual(won.tickets,[]);
  assert.ok(await button(ticketPage,'Scratch-Offs').isVisible());
  await ticketPage.locator('#ticket-collect').evaluate(node=>node.click());
  assert.equal((await run(ticketPage)).balance,won.balance);
  await ticketPage.evaluate(() => window.testRoll=0);
  await lucky.getByRole('button',{name:'Buy · $0.50'}).tap();
  await button(ticketPage,'Accessible Reveal').tap();
  await ticketPage.locator('#scratch-result').waitFor();
  assert.equal(await ticketPage.locator('#scratch-result').textContent(),'No prize');
  await ticketPage.locator('#scratch').getByRole('button',{name:'Continue',exact:true}).tap();
  assert.equal((await run(ticketPage)).balance,14_000_000);

  const marketPage = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  watch(marketPage);
  await marketPage.addInitScript(() => {
    const original=Crypto.prototype.getRandomValues;
    Crypto.prototype.getRandomValues=function(values){
      if(values instanceof Uint32Array && values.length===1){values[0]=window.stockSeed ?? 93844709;return values;}
      return original.call(this,values);
    };
  });
  await load(marketPage);
  await seed(marketPage,{...newRun(),balance:20_000_000,lifetime:20_000_000});
  await reload(marketPage);
  await start(marketPage);
  await marketPage.clock.install();
  await openPhone(marketPage);
  await openApp(marketPage,'Stocks');
  await button(marketPage,'25%').tap();
  assert.equal(await marketPage.getByLabel('Investment amount').inputValue(),'5.00');
  await marketPage.getByLabel('Investment amount').fill('20.01');
  assert.ok(await button(marketPage,'Buy').isDisabled());
  await marketPage.getByLabel('Investment amount').fill('0.01');
  await button(marketPage,'Buy').tap();
  assert.equal((await run(marketPage)).position.invested,'10000');
  assert.ok(await button(marketPage,'Buy').isDisabled());
  await button(marketPage,'Sell').tap();
  assert.equal((await run(marketPage)).position,null);
  assert.equal((await run(marketPage)).balance,20_000_000);
  assert.ok(await button(marketPage,'Sell').isDisabled());

  await marketPage.getByLabel('Investment amount').fill('5.00');
  await button(marketPage,'Buy').tap();
  await home(marketPage);
  await openApp(marketPage,'Side Hustle');
  await marketPage.clock.runFor(1480);
  const moving=await run(marketPage);
  assert.ok(moving.position.ticks>=2);
  await closePhone(marketPage);
  await saveExit(marketPage);
  const marketSaved=await run(marketPage);
  await marketPage.clock.fastForward(65_000);
  assert.deepEqual(await run(marketPage),marketSaved);
  await reload(marketPage);
  await start(marketPage);
  await openPhone(marketPage);
  await openApp(marketPage,'Stocks');
  await button(marketPage,'Sell').tap();
  assert.equal((await run(marketPage)).position,null);
  await marketPage.evaluate(() => window.stockSeed=1);
  await button(marketPage,'BLK').tap();
  await marketPage.getByLabel('Investment amount').fill('1.00');
  await button(marketPage,'Buy').tap();
  await marketPage.clock.runFor(720);
  await marketPage.getByText('Market crash · Position lost').waitFor();
  assert.equal((await run(marketPage)).marketResult.type,'crash');
  assert.ok(await button(marketPage,'Sell').isDisabled());
  assert.deepEqual(errors, []);
  const perf = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion:'reduce' });
  await load(perf);
  await start(perf);
  const throttle = await perf.context().newCDPSession(perf);
  await throttle.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const stats = await perf.evaluate(() => new Promise(resolve => {
    const frames = [];
    const start = performance.now();
    let last = start;
    function frame(now) {
      frames.push(now - last);
      last = now;
      if (now - start < 2500) requestAnimationFrame(frame);
      else {
        frames.sort((a, b) => a - b);
        resolve({ frames: frames.length, p95: Math.round(frames[Math.floor(frames.length * .95)]) });
      }
    }
    requestAnimationFrame(frame);
  }));
  assert.ok(stats.frames > 35, 'room animation keeps updating under CPU throttling');
  console.log(`Mobile Chromium 4× CPU throttle: ${stats.frames} frames in 2.5 seconds, p95 ${stats.p95} ms.`);
  console.log('Phase 5 desktop and mobile gameplay checks passed.');
} finally {
  await browser.close();
}
