import { DAY_MS, newRun } from './run.js';
import { PACKET_PRICE, UPGRADES, payoutAt } from './shop.js';
import { ACCRUAL_SCALE, BUSINESSES, MAX_BUSINESS_LEVEL } from './business.js';
import { toMicros } from './currency.js';
import { legacyTicket, MASK_SIZE, qualifies, readMask, TICKETS, winningSymbol } from './tickets.js';

import { COMPANIES, MARKET_HISTORY, MARKET_TICK, positionValue } from './market.js';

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
  return run.tickets.every((ticket, index) => {
    if (!ticket || !integer(ticket.id, run.nextTicketId - 1) || !ticket.id || ids.has(ticket.id) ||
      !integer(ticket.kind, TICKETS.length - 1) || !Array.isArray(ticket.symbols) ||
      ticket.symbols.length !== 6 || !ticket.symbols.every(symbol => integer(symbol, 5)) ||
      typeof ticket.complete !== 'boolean' || typeof ticket.mask !== 'string' ||
      !ticketMask.test(ticket.mask) || (index > 0 && !ticket.legacy)) return false;
    ids.add(ticket.id);
    const match = winningSymbol(ticket.symbols);
    const expected = ticket.legacy
      ? (ticket.legacySymbol === match && integer(ticket.prize, TICKETS[ticket.kind].max) ? ticket.prize : -1)
      : match === null ? 0 : TICKETS[ticket.kind].wins[match].prize;
    return expected === ticket.prize && (match !== null) === (ticket.prize > 0) &&
      ticket.complete === qualifies(readMask(ticket.mask));
  });
}

function validOrders(run) {
  if (!Array.isArray(run.deliveries)) return false;
  const types = new Set();
  for (const [index, order] of run.deliveries.entries()) {
    if (!order || typeof order.opened !== 'boolean' || (index && order.opened) || types.has(order.type)) return false;
    if (order.type === 'packet') {
      if (run.packetOwned) return false;
    } else if (order.type !== 'upgrade' || order.level !== run.upgradeLevel || !UPGRADES[order.level]) return false;
    types.add(order.type);
  }
  return true;
}

function restorePosition(data, result = false) {
  if (data === null) return null;
  if (!data || !integer(data.company, COMPANIES.length - 1) || !decimal(data.invested) ||
    BigInt(data.invested) < 10_000n || BigInt(data.invested) % 10_000n ||
    !integer(data.multiplier) || !integer(data.random, 0xffffffff) || !data.random ||
    !integer(data.ticks) || !Number.isInteger(data.trend) || Math.abs(data.trend) > COMPANIES[data.company].trend ||
    !Number.isFinite(data.remainder) || data.remainder < 0 || (!result && data.remainder >= MARKET_TICK) ||
    !Array.isArray(data.history) || !data.history.length || data.history.length > MARKET_HISTORY ||
    !data.history.every(value => integer(value)) || data.history.at(-1) !== data.multiplier) throw new Error('Unreadable market');
  const position = { ...data, invested: BigInt(data.invested) };
  if (!result) {
    if (!position.multiplier) throw new Error('Unreadable market');
    return position;
  }
  if (!decimal(data.value) || !['sold', 'crash'].includes(data.type) || (data.type === 'crash') !== !data.multiplier ||
    BigInt(data.value) !== positionValue(position)) throw new Error('Unreadable market result');
  return { ...position, value: BigInt(data.value) };
}

function serializePosition(data) {
  if (!data) return null;
  return { ...data, invested: String(data.invested), ...(data.value === undefined ? {} : { value: String(data.value) }) };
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
  if (version >= 4) {
    if (!decimal(run.balance) || !decimal(run.lifetime) || !phase(run.phaseMs) ||
      !Array.isArray(run.tickets) || !Array.isArray(run.deliveries)) throw new Error('Unreadable save');
    const balance = BigInt(run.balance);
    const lifetime = BigInt(run.lifetime);
    if (balance > lifetime) throw new Error('Unreadable save');
    if (version === 4) {
      if (!integer(run.nextTicketId) || !run.nextTicketId) throw new Error('Unreadable save');
      const paid = run.tickets.filter(ticket => !ticket.complete && !ticket.claimed);
      const purchased = new Map(run.deliveries.filter(order => order.type === 'ticket').map((order, index) => [order.ticketId, index]));
      paid.sort((a,b) => (purchased.get(a.id) ?? -1) - (purchased.get(b.id) ?? -1));
      migrated.tickets = paid.map(legacyTicket);
      migrated.nextTicketId = run.nextTicketId;
      migrated.deliveries = run.deliveries.filter(order => order.type !== 'ticket');
      migrated.phaseMs = run.phaseMs;
      if (!validTickets(migrated) || !validOrders(migrated)) throw new Error('Unreadable save');
      return { ...migrated, balance, lifetime };
    }
    if (!validTickets(run) || !validOrders(run)) throw new Error('Unreadable save');
    const position = restorePosition(run.position);
    const marketResult = restorePosition(run.marketResult, true);
    if (position && marketResult) throw new Error('Unreadable market state');
    return { ...run, balance, lifetime, position, marketResult };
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
    if (![1, 2, 3, 4, 5].includes(version) || !run || !integer(run.days, 1000) ||
      !phase(run.remainder) || !Number.isFinite(run.playMs) || run.playMs < 0) throw new Error('Unreadable save');
    return { raw, run: migrate(version, run) };
  }

  return {
    snapshot,
    read(slot) { return snapshot(slot).run; },
    write(slot, run, expected) {
      if (expected !== undefined && storage.getItem(key(slot)) !== expected) throw new Error('Save changed in another tab');
      const raw = JSON.stringify({ version: 5, run: { ...run, balance: String(run.balance), lifetime: String(run.lifetime), position: serializePosition(run.position), marketResult: serializePosition(run.marketResult) } });
      storage.setItem(key(slot), raw);
      return raw;
    },
    remove(slot) { storage.removeItem(key(slot)); }
  };
}
