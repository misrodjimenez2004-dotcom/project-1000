import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, DAY_MS, money, newRun, playtime, press } from '../src/run.js';
import { UPGRADES, buyPacket, buyUpgrade } from '../src/shop.js';
import { saveStore } from '../src/storage.js';

test('the button costs one day and adds exactly one cent per press', () => {
  const run = newRun();
  for (let count = 0; count < 100; count++) press(run);
  assert.equal(run.days, 900);
  assert.equal(run.cents, 100);
  assert.equal(money(run.cents), '$1.00');
  for (let count = 0; count < 1000; count++) press(run);
  assert.equal(run.days, 0);
  assert.equal(run.cents, 1000);
});

test('countdown carries partial days and stops accumulating playtime at zero', () => {
  const run = { ...newRun(), days: 2 };
  advance(run, 59_450);
  assert.equal(run.days, 2);
  press(run);
  assert.equal(run.remainder, 59_450);
  advance(run, 549);
  assert.equal(run.days, 1);
  advance(run, 5000);
  assert.deepEqual(run, { ...newRun(), cents: 1, days: 0, playMs: DAY_MS });
  assert.equal(playtime(run.playMs), '00:01:00');
});

test('slot storage preserves fractional timing and deletes one slot at a time', () => {
  const data = new Map();
  const store = saveStore({
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key)
  });
  assert.equal(store.read(1), null);
  const first = newRun();
  advance(first, 5234.25);
  press(first);
  store.write(1, first);
  store.write(2, newRun());
  assert.deepEqual(store.read(1), first);
  assert.deepEqual(store.read(2), newRun());
  store.remove(1);
  assert.equal(store.read(1), null);
  assert.deepEqual(store.read(2), newRun());
  data.set('project1000:v1:slot:3', '{');
  assert.throws(() => store.read(3));
});

test('Phase 1 saves migrate without changing balance or elapsed time', () => {
  const legacy = { cents: 87, days: 789, remainder: 12_345.5, playMs: 312_345.5 };
  const store = saveStore({ getItem: () => JSON.stringify({ version: 1, run: legacy }) });
  assert.deepEqual(store.read(1), { ...newRun(), ...legacy });
});

test('purchases require an active run and sufficient funds, and the packet is one-time', () => {
  const run = { ...newRun(), cents: 9 };
  const before = { ...run };
  assert.equal(buyPacket(run), false);
  assert.equal(buyUpgrade(run, 0), false);
  assert.deepEqual(run, before);
  run.cents = 20;
  assert.equal(buyPacket(run), true);
  assert.equal(run.cents, 10);
  assert.equal(buyPacket(run), false);
  assert.equal(run.cents, 10);
  run.days = 0;
  assert.equal(buyUpgrade(run, 0), false);
  press(run);
  assert.equal(run.cents, 10);
  assert.equal(buyPacket({ ...newRun(), days: 0, cents: 10 }), false);
});

test('all twelve upgrades charge the exact price and replace the payout', () => {
  const run = { ...newRun(), cents: 100_000_000 };
  const ladder = [
    [10, 2], [50, 5], [200, 12], [1_000, 35], [3_500, 100], [10_000, 300],
    [35_000, 1_000], [120_000, 3_500], [500_000, 15_000], [2_000_000, 65_000],
    [10_000_000, 300_000], [50_000_000, 1_500_000]
  ];
  assert.deepEqual(UPGRADES.map(({ price, payout }) => [price, payout]), ladder);
  for (const [level, [price, payout]] of ladder.entries()) {
    const { cents, days } = run;
    assert.equal(buyUpgrade(run, level + 1), false);
    assert.equal(buyUpgrade(run, level), true);
    assert.equal(buyUpgrade(run, level), false);
    assert.equal(run.cents, cents - price);
    assert.equal(run.payout, payout);
    assert.equal(run.days, days);
    press(run);
    assert.equal(run.cents, cents - price + payout);
    assert.equal(run.days, days - 1);
  }
  assert.equal(buyUpgrade(run, UPGRADES.length), false);
});
