import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, balanceCents, DAY_MS, earn, money, newRun, playtime, press } from '../src/run.js';
import { saveStore, SLOT_PREFIX } from '../src/storage.js';
import { UPGRADES, placeOrder, openDelivery, collectDelivery } from '../src/shop.js';
import {
  BUSINESSES, buyBusiness, costAt, incomeAt, MAX_BUSINESS_LEVEL, RATE_SCALE
} from '../src/business.js';

import { toMicros } from '../src/currency.js';
import { commitScratch, DRAW_WEIGHT, MASK_SIZE, newTicket, PANEL_CELLS, prizeAt, readMask, revealed, TICKETS } from '../src/tickets.js';

function fakeStorage() {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key)
  };
}

test('presses add the installed payout and remove one day', () => {
  const run = newRun();
  for (let count = 0; count < 100; count++) press(run);
  assert.equal(run.days, 900);
  assert.equal(money(balanceCents(run)), '$1.00');
  for (let count = 0; count < 1000; count++) press(run);
  assert.equal(run.days, 0);
  assert.equal(run.balance, 10_000_000n);
  assert.equal(run.lifetime, run.balance);
});

test('countdown carries partial days and active earnings stop exactly at zero', () => {
  const run = { ...newRun(), days: 2 };
  run.businessLevels[0] = 1;
  advance(run, 59_450);
  press(run);
  assert.equal(run.days, 1);
  assert.equal(run.remainder, 59_450);
  advance(run, 5000);
  assert.equal(run.days, 0);
  assert.equal(run.remainder, 0);
  assert.equal(run.balance, 70_000n);
  assert.equal(playtime(run.playMs), '00:01:00');
  advance(run, DAY_MS);
  assert.equal(run.balance, 70_000n);
  assert.equal(placeOrder(run, 'packet'), false);
  assert.equal(buyBusiness(run, 0, 1), false);
});

test('Phase 1 and Phase 2 slots migrate, preserving installed upgrades and ownership', () => {
  const legacy = { cents: 87, days: 789, remainder: 12_345.5, playMs: 312_345.5 };
  const storage = fakeStorage();
  const store = saveStore(storage);
  storage.setItem(SLOT_PREFIX + 1, JSON.stringify({ version: 1, run: legacy }));
  storage.setItem(SLOT_PREFIX + 2, JSON.stringify({ version: 2, run: { ...legacy, upgradeLevel: 2, payout: 5, packetOwned: true } }));
  const first = store.read(1);
  const second = store.read(2);
  assert.equal(first.balance, 870_000n);
  assert.equal(first.lifetime, first.balance);
  assert.equal(first.days, legacy.days);
  assert.equal(first.playMs, legacy.playMs);
  assert.equal(first.remainder, legacy.remainder);
  assert.equal(first.payout, 1);
  assert.equal(second.balance, first.balance);
  assert.equal(second.lifetime, 1_570_000n);
  assert.equal(second.payout, 5);
  assert.equal(second.packetOwned, true);
  assert.equal(second.upgradeLevel, 2);
  assert.deepEqual(second.deliveries, []);
  assert.equal(store.read(3), null);
  store.write(2, second);
  assert.equal(JSON.parse(storage.getItem(SLOT_PREFIX + 2)).version, 4);
  store.remove(1);
  assert.equal(store.read(1), null);
  assert.deepEqual(store.read(2), second);
});

test('paid deliveries survive reload in order, including opened packages', () => {
  const storage = fakeStorage();
  const store = saveStore(storage);
  let run = { ...newRun(), balance: 200_000n, lifetime: 200_000n };
  assert.equal(placeOrder(run, 'packet'), true);
  assert.equal(placeOrder(run, 'packet'), false);
  assert.equal(placeOrder(run, 'upgrade', 1), false);
  assert.equal(placeOrder(run, 'upgrade', 0), true);
  assert.equal(placeOrder(run, 'upgrade', 0), false);
  assert.equal(run.balance, 0n);
  assert.equal(run.packetOwned, false);
  assert.equal(run.payout, 1);
  assert.equal(collectDelivery(run), false);
  store.write(1, run);
  run = store.read(1);
  assert.deepEqual(run.deliveries, [{ type: 'packet', opened: false }, { type: 'upgrade', level: 0, opened: false }]);
  assert.equal(openDelivery(run), true);
  store.write(1, run);
  run = store.read(1);
  assert.equal(run.deliveries[0].opened, true);
  assert.equal(openDelivery(run), false);
  assert.equal(collectDelivery(run), true);
  assert.equal(run.packetOwned, true);
  assert.equal(placeOrder(run, 'packet'), false);
  assert.equal(openDelivery(run), true);
  assert.equal(collectDelivery(run), true);
  assert.equal(run.payout, 2);
  assert.equal(run.balance, 0n);
  assert.deepEqual(run.deliveries, []);
  assert.equal(collectDelivery(run), false);
});

test('all twenty-four sequential orders keep their prices and apply only on installation', () => {
  const run = { ...newRun(), balance: 10_000_000_000_000_000_001n };
  const ladder = [
    [10, 2], [50, 5], [200, 12], [1_000, 35], [3_500, 100], [10_000, 300],
    [35_000, 1_000], [120_000, 3_500], [500_000, 15_000], [2_000_000, 65_000],
    [10_000_000, 300_000], [50_000_000, 1_500_000],
    [75_000_000, 2_500_000], [120_000_000, 4_500_000], [200_000_000, 8_000_000],
    [350_000_000, 15_000_000], [600_000_000, 27_500_000], [1_000_000_000, 50_000_000],
    [1_800_000_000, 90_000_000], [3_000_000_000, 160_000_000], [5_000_000_000, 300_000_000],
    [8_500_000_000, 550_000_000], [15_000_000_000, 1_000_000_000], [25_000_000_000, 2_000_000_000]
  ];
  assert.deepEqual(UPGRADES.map(({ price, payout }) => [price, payout]), ladder);
  for (const [level, [price, payout]] of ladder.entries()) {
    const before = run.balance;
    const installed = run.payout;
    assert.equal(placeOrder(run, 'upgrade', level), true);
    assert.equal(run.balance, before - toMicros(price));
    assert.equal(run.payout, installed);
    assert.equal(openDelivery(run), true);
    assert.equal(run.payout, installed);
    assert.equal(collectDelivery(run), true);
    assert.equal(run.payout, payout);
  }
  assert.equal(placeOrder(run, 'upgrade', 24), false);
});

test('business upgrades preserve prices, rates, and level cap', () => {
  const run = newRun();
  for (let i = 0; i < 250; i++) press(run);
  assert.equal(buyBusiness(run, 1, 0), false);
  assert.equal(buyBusiness(run, 0, 0), true);
  assert.equal(run.balance, 1_500_000n);
  assert.equal(run.lifetime, 2_500_000n);
  assert.equal(costAt(BUSINESSES[0], 1), 180);
  assert.equal(costAt(BUSINESSES[0], 3), 583);
  assert.equal(incomeAt(BUSINESSES[0], 2), 1500 * RATE_SCALE);
  assert.equal(buyBusiness(run, 0, 1), false);
  run.balance += 1_000_000_000_000_000n;
  for (let level = 1; level < MAX_BUSINESS_LEVEL; level++) assert.equal(buyBusiness(run, 0, level), true);
  assert.equal(buyBusiness(run, 0, MAX_BUSINESS_LEVEL), false);
});

test('fixed-point passive accrual preserves fractional income and is independent of frame partitioning', () => {
  const initial = newRun();
  initial.businessLevels[0] = 1;
  const chunked = structuredClone(initial);
  advance(initial, 8_001.251);
  for (let i = 0; i < 8001; i++) advance(chunked, 1);
  advance(chunked, .251);
  assert.deepEqual(chunked, initial);
  assert.equal(initial.balance, 8_001n);
  assert.equal(balanceCents(initial), 0n);
  assert.ok(initial.incomeRemainder > 0);
  const store = saveStore(fakeStorage());
  store.write(1, initial);
  const restored = store.read(1);
  advance(restored, 1_998.749);
  assert.equal(restored.balance, 10_000n);
  assert.equal(restored.incomeRemainder, 0);
  assert.equal(restored.lifetime, 10_000n);
  assert.equal(restored.days, 1000);
});

test('city phase follows natural time, survives a whole-day press, and round-trips', () => {
  const run = newRun();
  advance(run, 42_011.125);
  press(run);
  assert.equal(run.days, 999);
  assert.equal(run.phaseMs, 42_011.125);
  advance(run, 18_000);
  assert.equal(run.days, 998);
  assert.equal(run.phaseMs, 11.125);
  const store = saveStore(fakeStorage());
  store.write(1, run);
  assert.deepEqual(store.read(1), run);
});

test('Phase 3 balances, business levels, deliveries and timing migrate without loss', () => {
  const storage = fakeStorage();
  const store = saveStore(storage);
  const old = {
    balance: 8_000_000_000_000_001, lifetime: 8_000_000_000_000_101, incomeRemainder: 713,
    days: 430, remainder: 42_201, playMs: 162_201, packetOwned: true, upgradeLevel: 11,
    payout: 300_000, deliveries: [{ type: 'upgrade', level: 11, opened: true }],
    businessLevels: [2, 3, 1, 0, 0, 0, 0, 0]
  };
  storage.setItem(SLOT_PREFIX + 1, JSON.stringify({ version: 3, run: old }));
  const { raw, run } = store.snapshot(1);
  assert.equal(run.balance, 8_000_000_000_000_001n);
  assert.equal(run.phaseMs, 42_201);
  assert.deepEqual(run.businessLevels, old.businessLevels);
  assert.deepEqual(run.deliveries, old.deliveries);
  assert.equal(run.incomeRemainder, 713);
  const written = store.write(1, run, raw);
  assert.throws(() => store.write(1, run, raw), /another tab/);
  assert.equal(store.snapshot(1).raw, written);
});

test('all six weighted tables enumerate to exactly 80 percent RTP', () => {
  for (const [index, ticket] of TICKETS.entries()) {
    const counts = new Map();
    let sum = 0n;
    for (let roll = 0; roll < DRAW_WEIGHT; roll++) {
      const prize = prizeAt(index, roll);
      counts.set(prize, (counts.get(prize) ?? 0) + 1);
      sum += BigInt(prize);
    }
    for (const entry of ticket.prizeTable) assert.equal(counts.get(entry.prize), entry.weight);
    assert.equal(sum * 5n, BigInt(ticket.price) * BigInt(DRAW_WEIGHT) * 4n);
    assert.equal(ticket.prizeTable.at(-1).prize, ticket.max);
  }
});

test('scratch state persists, only marked cells clear, and prizes are credited exactly once', () => {
  const store = saveStore(fakeStorage());
  const run = { ...newRun(), balance: 10_000_000_000_000_000_001n, lifetime: 10_000_000_000_000_000_001n };
  const winning = newTicket(1, 5, limit => limit - 1);
  const losing = newTicket(2, 0, () => 0);
  run.tickets.push(winning, losing);
  run.nextTicketId = 3;
  run.deliveries.push({ type: 'ticket', kind: 5, ticketId: 1, opened: false }, { type: 'ticket', kind: 0, ticketId: 2, opened: false });
  assert.equal(openDelivery(run), true);
  assert.equal(collectDelivery(run), true);
  const credit = (state, cents) => earn(state, toMicros(cents));
  assert.equal(commitScratch(run, 1, [0, 1, 2], credit), true);
  store.write(1, run);
  const saved = store.read(1);
  assert.equal(saved.tickets[0].prize, 100_000_000);
  assert.equal(saved.tickets[0].mask.length, MASK_SIZE);
  assert.equal(revealed(readMask(saved.tickets[0].mask), 2), true);
  assert.equal(revealed(readMask(saved.tickets[0].mask), 3), false);
  assert.equal(saved.tickets[0].complete, false);
  const cells = Array.from({length: PANEL_CELLS * 3}, (_, i) => i);
  const balance = saved.balance;
  assert.equal(commitScratch(saved, 1, cells, credit), true);
  assert.equal(saved.balance, balance + 1_000_000_000_000n);
  store.write(1, saved);
  const claimed = store.read(1);
  assert.equal(claimed.tickets[0].claimed, true);
  assert.equal(commitScratch(claimed, 1, cells, credit), false);
  assert.equal(claimed.balance, saved.balance);
  assert.equal(openDelivery(claimed), true);
  assert.equal(collectDelivery(claimed), true);
  assert.equal(commitScratch(claimed, 2, cells, credit), true);
  assert.equal(claimed.balance, saved.balance);
  assert.equal(claimed.tickets[1].claimed, false);
  assert.equal(claimed.tickets[1].complete, true);
  assert.equal(money(balanceCents(claimed)), '$10,000,001,000,000.00');
});

test('the industrial press has visibly distinct drawing layers at every level', async () => {
  const { drawMachine } = await import('../src/machine.js');
  const versions = new Set();
  for (let level = 0; level <= 24; level++) {
    const log = [];
    const noop = () => {};
    const context = {
      fillRect(...args) { log.push([this.fillStyle, ...args].join(',')); },
      moveTo(...args) { log.push('M' + args.join(',')); },
      lineTo(...args) { log.push('L' + args.join(',')); },
      translate(...args) { log.push('T' + args.join(',')); },
      save: noop, restore: noop, beginPath: noop, closePath: noop, clip: noop, fill: noop,
      createLinearGradient() { return { addColorStop(...args) { log.push('G' + args.join(',')); } }; },
      createRadialGradient() { return { addColorStop(...args) { log.push('R' + args.join(',')); } }; }
    };
    drawMachine(context, level);
    const signature = log.join('|');
    assert.ok(!versions.has(signature), 'Visual layer changed at Level ' + level);
    versions.add(signature);
  }
});
