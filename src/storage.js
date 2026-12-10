import { DAY_MS, newRun } from './run.js';

import { payoutAt } from './shop.js';

export const SLOT_COUNT = 3;
export const SLOT_PREFIX = 'project1000:v1:slot:';
const key = slot => SLOT_PREFIX + slot;

export function saveStore(storage) {
  function read(slot) {
    const raw = storage.getItem(key(slot));
    if (raw === null) return null;
    const { version, run } = JSON.parse(raw);
    if ((version !== 1 && version !== 2) || !run ||
      !Number.isSafeInteger(run.cents) || run.cents < 0 ||
      !Number.isSafeInteger(run.days) || run.days < 0 || run.days > 1000 ||
      !Number.isFinite(run.remainder) || run.remainder < 0 || run.remainder >= DAY_MS ||
      !Number.isFinite(run.playMs) || run.playMs < 0) {
      throw new Error('Unreadable save');
    }
    if (version === 1) return { ...newRun(), cents: run.cents, days: run.days, remainder: run.remainder, playMs: run.playMs };
    if (typeof run.packetOwned !== 'boolean' || !Number.isSafeInteger(run.upgradeLevel) ||
      !Number.isSafeInteger(run.payout) || run.payout !== payoutAt(run.upgradeLevel)) {
      throw new Error('Unreadable save');
    }
    return run;
  }

  return {
    read,
    write(slot, run) { storage.setItem(key(slot), JSON.stringify({ version: 2, run })); },
    remove(slot) { storage.removeItem(key(slot)); }
  };
}
