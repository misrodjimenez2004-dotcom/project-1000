import { START_PAYOUT } from './shop.js';
import { ACCRUAL_SCALE, BUSINESSES, MICRO_PER_CENT, passiveRate, revealBusinesses } from './business.js';

export const DAY_MS = 60_000;
export const SAVE_MS = 5_000;

export function newRun() {
  return {
    balance: 0, lifetime: 0, incomeRemainder: 0, days: 1000, remainder: 0, playMs: 0,
    packetOwned: false, upgradeLevel: 0, payout: START_PAYOUT, deliveries: [],
    businessLevels: BUSINESSES.map(() => 0),
    businessUnlocked: BUSINESSES.map((_, index) => !index)
  };
}

function earn(run, amount) {
  if (!amount) return;
  run.balance += amount;
  run.lifetime += amount;
  revealBusinesses(run);
}

export function advance(run, elapsed) {
  if (!run.days || elapsed <= 0) return run;
  const active = Math.min(elapsed, run.days * DAY_MS - run.remainder);
  const total = run.remainder + active;
  const before = Math.round(run.playMs * 1000);
  run.days -= Math.floor(total / DAY_MS);
  run.remainder = run.days ? total % DAY_MS : 0;
  run.playMs += active;

  const rate = passiveRate(run);
  if (rate) {
    const elapsedUs = Math.round(run.playMs * 1000) - before;
    const earned = BigInt(rate) * BigInt(elapsedUs) + BigInt(run.incomeRemainder);
    const scale = BigInt(ACCRUAL_SCALE);
    run.incomeRemainder = Number(earned % scale);
    earn(run, Number(earned / scale));
  }
  return run;
}

export function press(run) {
  if (!run.days) return;
  earn(run, run.payout * MICRO_PER_CENT);
  run.days -= 1;
  if (!run.days) run.remainder = 0;
}

export function balanceCents(run) {
  return Math.floor(run.balance / MICRO_PER_CENT);
}

export function money(cents) {
  return '$' + Math.floor(cents / 100).toLocaleString('en-US') + '.' + String(cents % 100).padStart(2, '0');
}

export function playtime(ms) {
  const seconds = Math.floor(ms / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':');
}
