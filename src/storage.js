import { DAY_MS } from './run.js';

export const SLOT_COUNT = 3;
const key = slot => 'project1000:v1:slot:' + slot;

export function saveStore(storage) {
  function read(slot) {
    const raw = storage.getItem(key(slot));
    if (raw === null) return null;
    const { version, run } = JSON.parse(raw);
    if (version !== 1 || !run ||
      !Number.isSafeInteger(run.cents) || run.cents < 0 || run.cents > 1000 ||
      !Number.isSafeInteger(run.days) || run.days < 0 || run.days > 1000 ||
      !Number.isFinite(run.remainder) || run.remainder < 0 || run.remainder >= DAY_MS ||
      !Number.isFinite(run.playMs) || run.playMs < 0) {
      throw new Error('Unreadable save');
    }
    return run;
  }

  return {
    read,
    write(slot, run) { storage.setItem(key(slot), JSON.stringify({ version: 1, run })); },
    remove(slot) { storage.removeItem(key(slot)); }
  };
}
