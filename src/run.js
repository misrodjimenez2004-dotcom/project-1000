import { advanceMarket } from './market.js';
import { START_PAYOUT } from './shop.js';
import { ACCRUAL_SCALE, BUSINESSES, passiveRate } from './business.js';

import { MICRO_PER_CENT, toMicros } from './currency.js';
export { money } from './currency.js';

export const DAY_MS = 60_000;
export const SAVE_MS = 5_000;

export function newRun() {
  return {
    balance: 0n, lifetime: 0n, incomeRemainder: 0, days: 1000, remainder: 0, playMs: 0, phaseMs: 0,
    packetOwned: false, upgradeLevel: 0, payout: START_PAYOUT, deliveries: [],
    businessLevels: BUSINESSES.map(() => 0),
    tickets: [], nextTicketId: 1, position: null, marketResult: null
  };
}

export function earn(run, amount) {
  if (!amount) return;
  run.balance += amount;
  run.lifetime += amount;
}

export function advance(run, elapsed) {
  if (!run.days || elapsed <= 0) return run;
  const active = Math.min(elapsed, run.days * DAY_MS - run.remainder);
  const total = run.remainder + active;
  const before = Math.round(run.playMs * 1000);
  run.days -= Math.floor(total / DAY_MS);
  run.remainder = run.days ? total % DAY_MS : 0;
  run.playMs += active;
  run.phaseMs = (run.phaseMs + active) % DAY_MS;

  advanceMarket(run, active);
  const rate = passiveRate(run);
  if (rate) {
    const elapsedUs = Math.round(run.playMs * 1000) - before;
    const earned = BigInt(rate) * BigInt(elapsedUs) + BigInt(run.incomeRemainder);
    const scale = BigInt(ACCRUAL_SCALE);
    run.incomeRemainder = Number(earned % scale);
    earn(run, earned / scale);
  }
  return run;
}

export function press(run) {
  if (!run.days) return;
  earn(run, toMicros(run.payout));
  run.days -= 1;
  if (!run.days) run.remainder = 0;
}

export function balanceCents(run) {
  return run.balance / MICRO_PER_CENT;
}

export function playtime(ms) {
  const seconds = Math.floor(ms / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':');
}
