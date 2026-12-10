const definitions = [
  ['Lucky Penny', 50, 1_000, 15, '#438c55', '#f0b86f', 'penny'],
  ['Cash Grab', 300, 10_000, 12, '#347c8a', '#a6eb8b', 'cash'],
  ['Gold Rush', 2_500, 100_000, 10, '#967028', '#ffde79', 'gold'],
  ['High Voltage', 25_000, 1_000_000, 10, '#414ba1', '#8af0f2', 'voltage'],
  ['Jackpot Fever', 100_000, 5_000_000, 8, '#913f6e', '#ffd58d', 'jackpot'],
  ['Doomsday Millions', 1_000_000, 100_000_000, 4, '#a04436', '#f5bb6c', 'doomsday']
];

export const DRAW_WEIGHT = 10_000;
export const GRID_COLUMNS = 22;
export const GRID_ROWS = 14;
export const PANEL_CELLS = GRID_COLUMNS * GRID_ROWS;
export const REVEAL_PER_PANEL = Math.ceil(PANEL_CELLS * .55);
export const MASK_SIZE = Math.ceil(PANEL_CELLS * 3 / 4);

export const TICKETS = definitions.map(([name, price, max, jackpotWeight, color, accent, design], index) => {
  const breakEvenWeight = 8_000 - 2 * 1_000 - 5 * 120 - max * jackpotWeight / price;
  return {
    name, price, max, color, accent, design, art: 'ticket:' + index,
    prizeTable: [
      { prize: 0, weight: DRAW_WEIGHT - breakEvenWeight - 1_000 - 120 - jackpotWeight },
      { prize: price, weight: breakEvenWeight },
      { prize: price * 2, weight: 1_000 },
      { prize: price * 5, weight: 120 },
      { prize: max, weight: jackpotWeight }
    ]
  };
});

function randomBelow(limit) {
  const buffer = new Uint32Array(1);
  const cutoff = 2 ** 32 - (2 ** 32 % limit);
  do crypto.getRandomValues(buffer); while (buffer[0] >= cutoff);
  return buffer[0] % limit;
}

export function prizeAt(kind, roll) {
  if (!Number.isInteger(roll) || roll < 0 || roll >= DRAW_WEIGHT || !TICKETS[kind]) throw new RangeError('Invalid ticket roll');
  for (const { prize, weight } of TICKETS[kind].prizeTable) {
    if (roll < weight) return prize;
    roll -= weight;
  }
  throw new Error('Invalid prize weights');
}

export function newTicket(id, kind, random = randomBelow) {
  const prize = prizeAt(kind, random(DRAW_WEIGHT));
  const first = random(6);
  const offset = 1 + random(5);
  return {
    id, kind, prize, symbols: prize ? [first, first, first] : [first, (first + offset) % 6, first],
    received: false, mask: '0'.repeat(MASK_SIZE), complete: false, claimed: false
  };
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
  if (!Number.isInteger(cell) || cell < 0 || cell >= PANEL_CELLS * 3 || revealed(bits, cell)) return false;
  bits[cell >> 2] |= 1 << (cell % 4);
  return true;
}

export function qualifies(bits) {
  for (let panel = 0; panel < 3; panel++) {
    let count = 0;
    for (let cell = panel * PANEL_CELLS; cell < (panel + 1) * PANEL_CELLS; cell++) count += Number(revealed(bits, cell));
    if (count < REVEAL_PER_PANEL) return false;
  }
  return true;
}

export function commitScratch(run, id, cells, credit) {
  const ticket = run.tickets.find(item => item.id === id);
  if (!run.days || !ticket?.received || ticket.complete) return false;
  const bits = readMask(ticket.mask);
  let changed = false;
  for (const cell of cells) if (revealCell(bits, cell)) changed = true;
  if (!changed) return false;
  ticket.mask = writeMask(bits);
  if (qualifies(bits)) {
    ticket.complete = true;
    ticket.claimed = ticket.prize > 0;
    if (ticket.claimed) credit(run, ticket.prize);
  }
  return true;
}
