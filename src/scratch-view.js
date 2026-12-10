import { money } from './currency.js';
import {
  GRID_COLUMNS, GRID_ROWS, PANEL_CELLS, readMask, revealCell, revealed, qualifies, TICKETS
} from './tickets.js';
import { drawTicketSymbol, spriteImage } from './sprites.js';

const CELL = 4;
const PANEL_X = [12, 124, 236];
const TOP = 12;
const WIDTH = 336;
const HEIGHT = 80;
const symbolNames = ['Coin', 'Bolt', 'Gem', 'Star', 'Clover', 'Bell'];

function pattern(ctx, x, y, w, h, seed, colors) {
  for (let py = y; py < y + h; py += 2) {
    for (let px = x; px < x + w; px += 2) {
      const noise = ((px * 73 + py * 131 + seed) ^ (px * py * 11)) & 15;
      ctx.fillStyle = colors[(noise + Math.floor(py / 12)) % colors.length];
      ctx.fillRect(px, py, 2, 2);
    }
  }
}

export function appendOdds(target, ticket) {
  const details = document.createElement('details');
  details.className = 'ticket-odds';
  const summary = document.createElement('summary');
  summary.textContent = 'Prizes & odds';
  const list = document.createElement('dl');
  for (const { prize, weight } of ticket.prizeTable) {
    const amount = document.createElement('dt');
    amount.textContent = prize ? money(prize) : 'No prize';
    const odds = document.createElement('dd');
    odds.textContent = (weight / 100).toFixed(2) + '%';
    list.append(amount, odds);
  }
  details.append(summary, list);
  target.append(details);
}

export function createScratchView(dialog, actions) {
  const queue = dialog.querySelector('.ticket-list');
  const inspection = dialog.querySelector('.ticket-inspection');
  const drawing = dialog.querySelector('.scratch-board');
  const face = drawing.querySelector('.scratch-symbols');
  const coat = drawing.querySelector('.scratch-coat');
  const dust = drawing.querySelector('.scratch-dust');
  for (const canvas of [face, coat, dust]) {
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
  }
  const c = coat.getContext('2d');
  const d = dust.getContext('2d');
  const result = dialog.querySelector('#scratch-result');
  const status = dialog.querySelector('#scratch-status');
  const odds = dialog.querySelector('.scratch-odds');
  const meter = dialog.querySelector('.scratch-meter');
  let current;
  let bits;
  let pointer = null;
  let last;
  let cursor = { x: WIDTH / 2, y: HEIGHT / 2 };
  let dirty = new Set();
  let timer;
  let soundAt = -Infinity;

  function flush(paused = false) {
    clearTimeout(timer);
    timer = undefined;
    if (!current || !dirty.size) return;
    const updated = actions.save(current.id, dirty, paused);
    if (!updated) {
      if (actions.canScratch()) status.textContent = 'Scratch progress could not be saved.';
      return;
    }
    dirty = new Set();
    current = updated;
    status.textContent = '';
    updateResult();
  }

  function cellRect(cell) {
    const panel = Math.floor(cell / PANEL_CELLS);
    const index = cell % PANEL_CELLS;
    return [PANEL_X[panel] + index % GRID_COLUMNS * CELL, TOP + Math.floor(index / GRID_COLUMNS) * CELL];
  }

  function erase(cell) {
    const [x, y] = cellRect(cell);
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.fillRect(x, y, CELL, CELL);
    c.restore();
  }

  function updateResult() {
    if (!current) return;
    const covered = [];
    for (let panel = 0; panel < 3; panel++) {
      let count = 0;
      for (let cell = panel * PANEL_CELLS; cell < (panel + 1) * PANEL_CELLS; cell++) count += Number(revealed(bits, cell));
      covered.push(Math.floor(count * 100 / PANEL_CELLS));
    }
    meter.textContent = 'Panels ' + covered.map(percent => percent + '%').join(' · ');
    result.hidden = !current.complete;
    if (current.complete) {
      const symbols = current.symbols.map(symbol => symbolNames[symbol]).join(' · ');
      result.textContent = current.claimed ? `${symbols} — ${money(current.prize)} credited` : `${symbols} — No prize`;
    }
  }

  function inspect(ticket) {
    current = ticket;
    bits = readMask(ticket.mask);
    dirty = new Set();
    cursor = { x: WIDTH / 2, y: HEIGHT / 2 };
    queue.hidden = true;
    inspection.hidden = false;
    const design = TICKETS[ticket.kind];
    dialog.querySelector('#scratch-title').textContent = design.name;
    const paper = dialog.querySelector('.scratch-ticket');
    paper.style.setProperty('--ticket-color', design.color);
    paper.style.setProperty('--ticket-accent', design.accent);
    paper.querySelector('.scratch-banner').replaceChildren(spriteImage(design.art));
    paper.querySelector('.scratch-rules').textContent = money(design.price) +
      ' · Scratch all three panels. Match three symbols to win.';
    const f = face.getContext('2d');
    f.clearRect(0, 0, WIDTH, HEIGHT);
    c.clearRect(0, 0, WIDTH, HEIGHT);
    d.clearRect(0, 0, WIDTH, HEIGHT);
    for (const [index, x] of PANEL_X.entries()) {
      f.fillStyle = '#2d231e';
      f.fillRect(x - 3, TOP - 3, GRID_COLUMNS * CELL + 6, GRID_ROWS * CELL + 6);
      pattern(f, x, TOP, GRID_COLUMNS * CELL, GRID_ROWS * CELL, ticket.id, ['#ded7b7', '#d8cdaa', '#e5ddc2']);
      drawTicketSymbol(f, ticket.symbols[index], x + 24, TOP + 7, 42, '#3c362e');
      pattern(c, x, TOP, GRID_COLUMNS * CELL, GRID_ROWS * CELL, ticket.id + index * 3, ['#888e91', '#a5a9a5', '#9ca4a4', '#bac0b9', '#afb4ad']);
      c.fillStyle = '#d7d9cb';
      c.fillRect(x + 3, TOP + 2, GRID_COLUMNS * CELL - 7, 1);
    }
    for (let cell = 0; cell < PANEL_CELLS * 3; cell++) if (revealed(bits, cell)) erase(cell);
    odds.replaceChildren();
    appendOdds(odds, design);
    status.textContent = '';
    updateResult();
    coat.focus({ preventScroll: true });
  }

  function list() {
    flush();
    current = undefined;
    inspection.hidden = true;
    queue.hidden = false;
    dialog.querySelector('#scratch-title').textContent = 'Ticket holder';
    queue.replaceChildren();
    for (const ticket of actions.getRun().tickets.filter(item => item.received).reverse()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ticket-list-item';
      button.append(spriteImage(TICKETS[ticket.kind].art), document.createTextNode(TICKETS[ticket.kind].name));
      const label = document.createElement('small');
      label.textContent = ticket.claimed ? money(ticket.prize) + ' credited' :
        ticket.complete ? 'No prize' : /[1-9a-f]/.test(ticket.mask) ? 'In progress' : 'Unopened';
      button.append(label);
      button.addEventListener('click', () => inspect(ticket));
      queue.append(button);
    }
  }

  function open() {
    if (dialog.open) return;
    list();
    dialog.showModal();
  }

  function point(event) {
    const bounds = coat.getBoundingClientRect();
    return { x: (event.clientX - bounds.left) * WIDTH / bounds.width, y: (event.clientY - bounds.top) * HEIGHT / bounds.height };
  }

  function brush(x, y) {
    const radius = 9;
    for (const [panel, left] of PANEL_X.entries()) {
      const first = Math.max(0, Math.floor((x - radius - left) / CELL));
      const right = Math.min(GRID_COLUMNS - 1, Math.floor((x + radius - left) / CELL));
      const top = Math.max(0, Math.floor((y - radius - TOP) / CELL));
      const bottom = Math.min(GRID_ROWS - 1, Math.floor((y + radius - TOP) / CELL));
      for (let row = top; row <= bottom; row++) {
        for (let col = first; col <= right; col++) {
          if (Math.hypot(left + (col + .5) * CELL - x, TOP + (row + .5) * CELL - y) > radius) continue;
          const cell = panel * PANEL_CELLS + row * GRID_COLUMNS + col;
          if (!revealCell(bits, cell)) continue;
          dirty.add(cell);
          erase(cell);
        }
      }
    }
  }

  function stroke(next) {
    if (!current || current.complete || !actions.canScratch()) return;
    const from = last ?? next;
    const distance = Math.hypot(next.x - from.x, next.y - from.y);
    const steps = Math.max(1, Math.ceil(distance / 3));
    for (let step = 0; step <= steps; step++) {
      const t = step / steps;
      brush(from.x + (next.x - from.x) * t, from.y + (next.y - from.y) * t);
    }
    last = next;
    if (!dirty.size) return;
    d.clearRect(0, 0, WIDTH, HEIGHT);
    d.fillStyle = '#ebe7cbb0';
    for (let i = 0; i < 9; i++) d.fillRect(Math.round(next.x + (i * 7 % 23) - 11), Math.round(next.y + i * 11 % 19 - 9), 2, 1);
    if (performance.now() - soundAt > 82) {
      soundAt = performance.now();
      actions.sound();
    }
    updateResult();
    if (qualifies(bits)) flush();
    else timer ??= setTimeout(flush, 160);
  }

  function end(event) {
    if (event.pointerId !== pointer) return;
    pointer = null;
    last = undefined;
    d.clearRect(0, 0, WIDTH, HEIGHT);
    flush();
  }

  coat.addEventListener('pointerdown', event => {
    if (pointer !== null || event.button !== 0 || !current || !actions.canScratch()) return;
    pointer = event.pointerId;
    coat.setPointerCapture(pointer);
    stroke(point(event));
  });
  coat.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer) return;
    const samples = event.getCoalescedEvents?.();
    for (const sample of samples?.length ? samples : [event]) stroke(point(sample));
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) coat.addEventListener(type, end);
  coat.addEventListener('keydown', event => {
    const shifts = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] };
    if (!shifts[event.key] && event.key !== ' ') return;
    event.preventDefault();
    const [dx, dy] = shifts[event.key] ?? [0, 0];
    cursor = { x: Math.max(8, Math.min(WIDTH - 8, cursor.x + dx)), y: Math.max(8, Math.min(HEIGHT - 8, cursor.y + dy)) };
    last = undefined;
    if (event.key === ' ' || event.shiftKey) stroke(cursor);
    d.clearRect(0, 0, WIDTH, HEIGHT);
    d.strokeStyle = '#e42f46';
    d.strokeRect(cursor.x - 5, cursor.y - 5, 10, 10);
  });
  dialog.querySelector('#ticket-back').addEventListener('click', list);
  dialog.addEventListener('close', () => { if (!dialog.open) { flush(); current = undefined; pointer = null; last = undefined; } });
  return { open, flush };
}
