import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, DAY_MS, money, newRun, playtime, press } from '../src/run.js';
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
  assert.deepEqual(run, { cents: 1, days: 0, remainder: 0, playMs: DAY_MS });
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
