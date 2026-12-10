const definitions = [
  ['Lucky Penny', 50, [25,50,100,200,500,1000], [3500,0,900,350,50,8], '#41654c', '#d9ae72', 'penny'],
  ['Cash Grab', 300, [100,300,500,1000,2500,10000], [3501,0,900,350,50,8], '#325448', '#e0c485', 'cash'],
  ['Gold Rush', 2500, [1000,2500,5000,10000,25000,100000], [3500,0,900,350,50,8], '#785637', '#f9d887', 'gold'],
  ['High Voltage', 25000, [10000,25000,50000,100000,250000,1000000], [3500,0,900,350,50,8], '#354d92', '#f7da70', 'voltage'],
  ['Jackpot Fever', 100000, [50000,100000,250000,500000,1000000,5000000], [3500,0,900,350,50,8], '#80365a', '#fbc888', 'jackpot'],
  ['Doomsday Millions', 1000000, [500000,1000000,2500000,5000000,10000000,100000000], [3500,0,900,350,50,8], '#3a4039', '#d7d97b', 'doomsday']
];

export const DRAW_WEIGHT = 10_000;
export const GRID_COLUMNS = 22;
export const GRID_ROWS = 14;
export const PANEL_CELLS = GRID_COLUMNS * GRID_ROWS;
export const PANEL_COUNT = 6;
export const REVEAL_PER_PANEL = Math.ceil(PANEL_CELLS * .55);
export const MASK_SIZE = Math.ceil(PANEL_CELLS * PANEL_COUNT / 4);
export const SYMBOL_NAMES = ['Coin', 'Clover', 'Bell', 'Bolt', 'Gem', 'Crown'];

export const TICKETS = definitions.map(([name, price, prizes, weights, color, accent, design], index) => {
  const other = prizes.reduce((sum, prize, i) => i === 1 ? sum : sum + prize * weights[i], 0);
  // The break-even weight is the closest integer to the 80% target.
  const wins = prizes.map((prize, symbol) => ({
    prize, symbol, weight: symbol === 1 ? Math.round((price * 8000 - other) / prize) : weights[symbol]
  }));
  return { name, price, max: prizes.at(-1), color, accent, design, art: 'ticket:' + index, wins,
    prizeTable: [{ prize: 0, symbol: null, weight: DRAW_WEIGHT - wins.reduce((sum, item) => sum + item.weight, 0) }, ...wins] };
});

function randomBelow(limit) {
  const buffer = new Uint32Array(1);
  const cutoff = 2 ** 32 - (2 ** 32 % limit);
  do crypto.getRandomValues(buffer); while (buffer[0] >= cutoff);
  return buffer[0] % limit;
}

export function outcomeAt(kind, roll) {
  if (!Number.isInteger(roll) || roll < 0 || roll >= DRAW_WEIGHT || !TICKETS[kind]) throw new RangeError('Invalid ticket draw');
  for (const outcome of TICKETS[kind].prizeTable) {
    if (roll < outcome.weight) return outcome;
    roll -= outcome.weight;
  }
  throw new Error('Invalid prize weights');
}
export const prizeAt = (kind, roll) => outcomeAt(kind, roll).prize;

export function winningSymbol(symbols) {
  const counts = Array(6).fill(0);
  for (const symbol of symbols) counts[symbol]++;
  const matches = counts.flatMap((count, symbol) => count === 3 ? [symbol] : []);
  return matches.length === 1 && counts.every(count => count <= 3) ? matches[0] : null;
}

export function newTicket(id, kind, random = randomBelow) {
  const result = outcomeAt(kind, random(DRAW_WEIGHT));
  const symbols = [0, 1, 2, 3, 4, 5];
  if (result.symbol !== null) {
    const others = symbols.filter(symbol => symbol !== result.symbol);
    const offset = random(others.length);
    symbols.splice(0, 6, result.symbol, result.symbol, result.symbol, others[offset],
      others[(offset + 1) % 5], others[(offset + 2) % 5]);
  } else {
    // Two pairs and two singles, with their identities shuffled independently.
    for (let index = 5; index > 0; index--) {
      const other = random(index + 1);
      [symbols[index], symbols[other]] = [symbols[other], symbols[index]];
    }
    symbols[4] = symbols[0];
    symbols[5] = symbols[1];
  }
  for (let index = 5; index > 0; index--) {
    const other = random(index + 1);
    [symbols[index], symbols[other]] = [symbols[other], symbols[index]];
  }
  return { id, kind, prize: result.prize, symbols, mask: '0'.repeat(MASK_SIZE), complete: false };
}

export function legacyTicket(ticket) {
  // Preserve the old draw and mask, even when that specific reward is absent from the new legend.
  const first = ticket.symbols[0];
  const fillers = [0,1,2,3,4,5].filter(symbol => !ticket.symbols.includes(symbol)).slice(0,3);
  return { id: ticket.id, kind: ticket.kind, prize: ticket.prize, symbols: [...ticket.symbols,...fillers],
    mask: ticket.mask.padEnd(MASK_SIZE,'0'), complete: false, legacy: true,
    legacySymbol: ticket.prize ? first : null };
}

export function readMask(mask) {
  return Array.from(mask, digit => Number.parseInt(digit, 16));
}

export function writeMask(bits) {
  return bits.map(value => value.toString(16)).join('');
}

export function revealed(bits, cell) {
  return Boolean(bits[cell >> 2] & (1 << (cell % 4)));
}

export function revealCell(bits, cell) {
  if (!Number.isInteger(cell) || cell < 0 || cell >= PANEL_CELLS * PANEL_COUNT || revealed(bits, cell)) return false;
  bits[cell >> 2] |= 1 << (cell % 4);
  return true;
}

export function panelCounts(bits) {
  return Array.from({length:PANEL_COUNT}, (_, panel) => {
    let count = 0;
    for (let cell = panel * PANEL_CELLS; cell < (panel + 1) * PANEL_CELLS; cell++) count += Number(revealed(bits, cell));
    return count;
  });
}

export function qualifies(bits) {
  return panelCounts(bits).every(count => count >= REVEAL_PER_PANEL);
}

export function commitScratch(run, id, cells) {
  const ticket = run.tickets[0];
  if (!run.days || ticket?.id !== id || ticket.complete) return false;
  const bits = readMask(ticket.mask);
  let changed = false;
  for (const cell of cells) if (revealCell(bits, cell)) changed = true;
  if (!changed) return false;
  ticket.mask = writeMask(bits);
  ticket.complete = qualifies(bits);
  return true;
}

export function collectTicket(run, id, credit) {
  const ticket = run.tickets[0];
  if (!run.days || ticket?.id !== id || !ticket.complete) return false;
  if (ticket.prize) credit(run, ticket.prize);
  run.tickets.shift();
  return true;
}
