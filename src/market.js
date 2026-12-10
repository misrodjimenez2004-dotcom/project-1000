export const COMPANIES = [
  { name: 'Evergreen Energy', ticker: 'EVE', volatility: 'Low', step: 115, trend: 16, risk: 13, accent: '#98cf9a' },
  { name: 'Titan Industries', ticker: 'TTN', volatility: 'Medium', step: 245, trend: 30, risk: 30, accent: '#e5bd82' },
  { name: 'Nuclear Industries', ticker: 'NUK', volatility: 'High', step: 470, trend: 49, risk: 60, accent: '#d4e178' },
  { name: 'Blackout Technologies', ticker: 'BLK', volatility: 'Extreme', step: 820, trend: 78, risk: 110, accent: '#c7ace9' }
];

export const MARKET_TICK = 650;
export const PAR = 10_000;
export const MARKET_HISTORY = 100;
const uintRange = 0x1_0000_0000;

function random(position) {
  let value = position.random;
  value ^= value << 13;
  value ^= value >>> 17;
  value ^= value << 5;
  position.random = value >>> 0;
  return position.random / uintRange;
}

export function buyPosition(run, company, cents, seed = () => crypto.getRandomValues(new Uint32Array(1))[0]) {
  if (!run.days || run.position || !COMPANIES[company] || typeof cents !== 'bigint' || cents < 1n) return false;
  const invested = cents * 10_000n;
  if (run.balance < invested) return false;
  run.balance -= invested;
  run.marketResult = null;
  run.position = {
    company, invested, multiplier: PAR, remainder: 0, history: [PAR],
    random: seed() >>> 0 || 0x724aea9d, trend: 0, ticks: 0
  };
  return true;
}

export function positionValue(position) {
  return position.invested * BigInt(position.multiplier) / BigInt(PAR);
}

export function sellPosition(run, credit) {
  const position = run.position;
  if (!run.days || !position) return false;
  const value = positionValue(position);
  credit(run, value, value > position.invested ? value - position.invested : 0n);
  run.marketResult = { type: 'sold', ...position, value };
  run.position = null;
  return true;
}

export function advanceMarket(run, elapsed) {
  const position = run.position;
  if (!position) return false;
  position.remainder += elapsed;
  const company = COMPANIES[position.company];
  let changed = false;
  while (position.remainder >= MARKET_TICK) {
    position.remainder -= MARKET_TICK;
    position.ticks++;
    changed = true;
    const crash = random(position) * PAR < company.risk;
    if (crash) {
      position.multiplier = 0;
    } else {
      if (position.ticks % 7 === 1) position.trend = Math.floor((random(position) * 2 - 1) * company.trend);
      const shock = Math.round((random(position) + random(position) - 1) * company.step);
      const pressure = Math.round((position.multiplier - PAR) * .008);
      position.multiplier = Math.max(0, position.multiplier + shock + position.trend - pressure - 5);
    }
    position.history.push(position.multiplier);
    if (position.history.length > MARKET_HISTORY) position.history.shift();
    if (!position.multiplier) {
      run.marketResult = { type: 'crash', ...position, value: 0n };
      run.position = null;
      break;
    }
  }
  return changed;
}

export function parseStake(input) {
  const match = /^([0-9]+)(?:\.([0-9]{0,2}))?$/.exec(input.trim());
  if (!match) return null;
  return BigInt(match[1]) * 100n + BigInt((match[2] ?? '').padEnd(2, '0'));
}
