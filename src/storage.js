import { DAY_MS, newRun } from './run.js';
import { PACKET_PRICE, UPGRADES, payoutAt } from './shop.js';
import { ACCRUAL_SCALE, BUSINESSES, MAX_BUSINESS_LEVEL } from './business.js';
import { toMicros } from './currency.js';
import { MASK_SIZE, qualifies, readMask, TICKETS } from './tickets.js';

export const SLOT_COUNT = 3;
export const SLOT_PREFIX = 'project1000:v1:slot:';
const key = slot => SLOT_PREFIX + slot;
const integer = (value, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(value) && value >= 0 && value <= max;
const decimal = value => typeof value === 'string' && /^(0|[1-9][0-9]*)$/.test(value);
const phase = value => Number.isFinite(value) && value >= 0 && value < DAY_MS;
const ticketMask = new RegExp('^[0-9a-f]{' + MASK_SIZE + '}$');

function validInstalled(run) {
  return typeof run.packetOwned === 'boolean' && integer(run.upgradeLevel, UPGRADES.length) &&
    run.payout === payoutAt(run.upgradeLevel);
}

function validTickets(run) {
  if (!Array.isArray(run.tickets) || !integer(run.nextTicketId) || !run.nextTicketId) return false;
  const ids = new Set();
  return run.tickets.every(ticket => {
    if (!ticket || !integer(ticket.id, run.nextTicketId - 1) || !ticket.id || ids.has(ticket.id) ||
      !integer(ticket.kind, TICKETS.length - 1) || !Array.isArray(ticket.symbols) ||
      ticket.symbols.length !== 3 || !ticket.symbols.every(symbol => integer(symbol, 5)) ||
      !['received', 'complete', 'claimed'].every(key => typeof ticket[key] === 'boolean') ||
      typeof ticket.mask !== 'string' || !ticketMask.test(ticket.mask)) return false;
    ids.add(ticket.id);
    const match = ticket.symbols.every(symbol => symbol === ticket.symbols[0]);
    return TICKETS[ticket.kind].prizeTable.some(entry => entry.prize === ticket.prize) &&
      match === (ticket.prize > 0) && ticket.claimed === (ticket.complete && match) &&
      (ticket.received || !/[1-9a-f]/.test(ticket.mask)) && ticket.complete === qualifies(readMask(ticket.mask));
  });
}

function validOrders(run) {
  if (!Array.isArray(run.deliveries)) return false;
  const types = new Set();
  const pending = new Map(run.tickets.filter(ticket => !ticket.received).map(ticket => [ticket.id, ticket]));
  for (const [index, order] of run.deliveries.entries()) {
    if (!order || typeof order.opened !== 'boolean' || (index && order.opened)) return false;
    if (order.type === 'ticket') {
      if (pending.get(order.ticketId)?.kind !== order.kind || !pending.has(order.ticketId)) return false;
      pending.delete(order.ticketId);
      continue;
    }
    if (types.has(order.type)) return false;
    if (order.type === 'packet') {
      if (run.packetOwned) return false;
    } else if (order.type !== 'upgrade' || order.level !== run.upgradeLevel || !UPGRADES[order.level]) return false;
    types.add(order.type);
  }
  return !pending.size;
}

function validBusinesses(run) {
  return Array.isArray(run.businessLevels) && run.businessLevels.length === BUSINESSES.length &&
    run.businessLevels.every(level => integer(level, MAX_BUSINESS_LEVEL));
}

function migrate(version, run) {
  const migrated = { ...newRun(), days: run.days, remainder: run.remainder, playMs: run.playMs, phaseMs: run.remainder };
  if (version >= 2) {
    if (!validInstalled(run)) throw new Error('Unreadable save');
    migrated.packetOwned = run.packetOwned;
    migrated.upgradeLevel = run.upgradeLevel;
    migrated.payout = run.payout;
  }
  if (version >= 3) {
    if (!validBusinesses(run) || !integer(run.incomeRemainder, ACCRUAL_SCALE - 1)) throw new Error('Unreadable save');
    migrated.businessLevels = run.businessLevels;
    migrated.incomeRemainder = run.incomeRemainder;
    migrated.deliveries = run.deliveries;
  }
  if (version === 4) {
    if (!decimal(run.balance) || !decimal(run.lifetime) || !phase(run.phaseMs) || !validTickets(run) || !validOrders(run)) throw new Error('Unreadable save');
    const balance = BigInt(run.balance);
    const lifetime = BigInt(run.lifetime);
    if (balance > lifetime) throw new Error('Unreadable save');
    return { ...run, balance, lifetime };
  }
  if (version === 3) {
    if (!integer(run.lifetime) || !integer(run.balance, run.lifetime) || !validOrders(migrated)) throw new Error('Unreadable save');
    migrated.balance = BigInt(run.balance);
    migrated.lifetime = BigInt(run.lifetime);
    return migrated;
  }
  if (!integer(run.cents)) throw new Error('Unreadable save');
  const pastCosts = UPGRADES.slice(0, migrated.upgradeLevel).reduce((sum, upgrade) => sum + BigInt(upgrade.price), 0n) +
    (migrated.packetOwned ? BigInt(PACKET_PRICE) : 0n);
  migrated.balance = toMicros(run.cents);
  migrated.lifetime = toMicros(BigInt(run.cents) + pastCosts);
  return migrated;
}

export function saveStore(storage) {
  function snapshot(slot) {
    const raw = storage.getItem(key(slot));
    if (raw === null) return { raw, run: null };
    const { version, run } = JSON.parse(raw);
    if (![1, 2, 3, 4].includes(version) || !run || !integer(run.days, 1000) ||
      !phase(run.remainder) || !Number.isFinite(run.playMs) || run.playMs < 0) throw new Error('Unreadable save');
    return { raw, run: migrate(version, run) };
  }

  return {
    snapshot,
    read(slot) { return snapshot(slot).run; },
    write(slot, run, expected) {
      if (expected !== undefined && storage.getItem(key(slot)) !== expected) throw new Error('Save changed in another tab');
      const raw = JSON.stringify({ version: 4, run: { ...run, balance: String(run.balance), lifetime: String(run.lifetime) } });
      storage.setItem(key(slot), raw);
      return raw;
    },
    remove(slot) { storage.removeItem(key(slot)); }
  };
}
