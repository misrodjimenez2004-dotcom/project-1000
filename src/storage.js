import { DAY_MS, newRun } from './run.js';
import { PACKET_PRICE, UPGRADES, payoutAt } from './shop.js';
import { ACCRUAL_SCALE, BUSINESSES, MAX_BUSINESS_LEVEL, MICRO_PER_CENT, revealBusinesses } from './business.js';

export const SLOT_COUNT = 3;
export const SLOT_PREFIX = 'project1000:v1:slot:';
const key = slot => SLOT_PREFIX + slot;
const integer = (value, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(value) && value >= 0 && value <= max;

function validInstalled(run) {
  return typeof run.packetOwned === 'boolean' && integer(run.upgradeLevel, UPGRADES.length) &&
    run.payout === payoutAt(run.upgradeLevel);
}

function validOrders(run) {
  if (!Array.isArray(run.deliveries) || run.deliveries.length > 2) return false;
  const types = new Set();
  for (const [index, order] of run.deliveries.entries()) {
    if (!order || types.has(order.type) || typeof order.opened !== 'boolean' || (index && order.opened)) return false;
    if (order.type === 'packet') {
      if (run.packetOwned) return false;
    } else if (order.type !== 'upgrade' || order.level !== run.upgradeLevel || !UPGRADES[order.level]) return false;
    types.add(order.type);
  }
  return true;
}

function validBusinesses(run) {
  return Array.isArray(run.businessLevels) && Array.isArray(run.businessUnlocked) &&
    run.businessLevels.length === BUSINESSES.length && run.businessUnlocked.length === BUSINESSES.length &&
    BUSINESSES.every((_, index) =>
      integer(run.businessLevels[index], MAX_BUSINESS_LEVEL) &&
      typeof run.businessUnlocked[index] === 'boolean' &&
      (run.businessUnlocked[index] || !run.businessLevels[index]));
}

function migrate(version, run) {
  if (version === 3) {
    if (!validInstalled(run) || !validBusinesses(run) || !validOrders(run) ||
      !integer(run.lifetime) || !integer(run.balance, run.lifetime) ||
      !integer(run.incomeRemainder, ACCRUAL_SCALE - 1)) throw new Error('Unreadable save');
    return run;
  }
  if (!integer(run.cents, Math.floor(Number.MAX_SAFE_INTEGER / MICRO_PER_CENT)) ||
    (version === 2 && !validInstalled(run))) throw new Error('Unreadable save');

  const migrated = { ...newRun(), days: run.days, remainder: run.remainder, playMs: run.playMs };
  if (version === 2) {
    migrated.packetOwned = run.packetOwned;
    migrated.upgradeLevel = run.upgradeLevel;
    migrated.payout = run.payout;
  }
  const pastCosts = UPGRADES.slice(0, migrated.upgradeLevel).reduce((sum, upgrade) => sum + upgrade.price, 0) +
    (migrated.packetOwned ? PACKET_PRICE : 0);
  migrated.balance = run.cents * MICRO_PER_CENT;
  migrated.lifetime = (run.cents + pastCosts) * MICRO_PER_CENT;
  if (!integer(migrated.lifetime)) throw new Error('Unreadable save');
  revealBusinesses(migrated);
  return migrated;
}

export function saveStore(storage) {
  function read(slot) {
    const raw = storage.getItem(key(slot));
    if (raw === null) return null;
    const { version, run } = JSON.parse(raw);
    if (![1, 2, 3].includes(version) || !run || !integer(run.days, 1000) ||
      !Number.isFinite(run.remainder) || run.remainder < 0 || run.remainder >= DAY_MS ||
      !Number.isFinite(run.playMs) || run.playMs < 0) throw new Error('Unreadable save');
    return migrate(version, run);
  }

  return {
    read,
    write(slot, run) { storage.setItem(key(slot), JSON.stringify({ version: 3, run })); },
    remove(slot) { storage.removeItem(key(slot)); }
  };
}
