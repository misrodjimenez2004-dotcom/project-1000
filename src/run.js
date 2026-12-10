import { START_PAYOUT } from './shop.js';

export const DAY_MS = 60_000;
export const SAVE_MS = 5_000;

export function newRun() {
  return { cents: 0, days: 1000, remainder: 0, playMs: 0, packetOwned: false, upgradeLevel: 0, payout: START_PAYOUT };
}

export function advance(run, elapsed) {
  if (!run.days) return run;
  const active = Math.min(elapsed, run.days * DAY_MS - run.remainder);
  const total = run.remainder + active;
  run.days -= Math.floor(total / DAY_MS);
  run.remainder = run.days ? total % DAY_MS : 0;
  run.playMs += active;
  return run;
}

export function press(run) {
  if (!run.days) return;
  run.cents += run.payout;
  run.days -= 1;
  if (!run.days) run.remainder = 0;
}

export function money(cents) {
  return '$' + Math.floor(cents / 100).toLocaleString('en-US') + '.' + String(cents % 100).padStart(2, '0');
}

export function playtime(ms) {
  const seconds = Math.floor(ms / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':');
}
