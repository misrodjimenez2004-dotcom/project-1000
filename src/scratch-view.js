import { money } from './currency.js';
import {
  GRID_COLUMNS, GRID_ROWS, PANEL_CELLS, PANEL_COUNT, readMask, revealCell, revealed,
  panelCounts, SYMBOL_NAMES, TICKETS, winningSymbol
} from './tickets.js';
import { drawTicketSymbol, spriteImage } from './sprites.js';

const CELL = 4;
const PANEL_X = [12, 124, 236];
const PANEL_Y = [10, 80];
const WIDTH = 336;
const HEIGHT = 146;
const RADIUS = 10;
const boundsOf = panel => [PANEL_X[panel % 3], PANEL_Y[Math.floor(panel / 3)]];

function pattern(ctx, x, y, w, h, seed, colors) {
  for (let py = y; py < y + h; py += 2) {
    for (let px = x; px < x + w; px += 2) {
      const noise = ((px * 73 + py * 131 + seed) ^ (px * py * 11)) & 15;
      ctx.fillStyle = colors[(noise + Math.floor(py / 12)) % colors.length];
      ctx.fillRect(px, py, 2, 2);
    }
  }
}

function symbolImage(symbol) {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  drawTicketSymbol(canvas.getContext('2d'), symbol, 0, 0, 32, '#332b36');
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

export function appendOdds(target, design, legacy) {
  const details = document.createElement('details');
  details.className = 'ticket-odds';
  const summary = document.createElement('summary');
  summary.textContent = 'Prize legend & odds';
  const list = document.createElement('dl');
  for (const { symbol, prize, weight } of [...design.wins, design.prizeTable[0]]) {
    const amount = document.createElement('dt');
    if (symbol !== null) amount.append(symbolImage(symbol));
    amount.append(symbol === null ? 'No prize' : SYMBOL_NAMES[symbol] + ' · ' + money(prize));
    const odds = document.createElement('dd');
    odds.textContent = (weight / 100).toFixed(2) + '%';
    list.append(amount, odds);
  }
  if (legacy?.legacy) {
    const note = document.createElement('p');
    note.textContent = 'Earlier ticket · Original payout rules apply. Scratch to reveal the result.';
    details.append(summary, note);
  } else details.append(summary, list);
  target.append(details);
}

// A touch drag can suppress the compatibility click on the next tap.
function scratchControl(button, activate) {
  let start;
  button.addEventListener('touchstart', event => {
    const touch = event.changedTouches[0];
    start = event.touches.length === 1 ? { id: touch.identifier, x: touch.clientX, y: touch.clientY } : null;
  }, { passive: true });
  button.addEventListener('touchcancel', () => { start = null; }, { passive: true });
  button.addEventListener('touchend', event => {
    const touch = Array.from(event.changedTouches).find(item => item.identifier === start?.id);
    const stationary = touch && Math.hypot(touch.clientX - start.x, touch.clientY - start.y) < 12;
    start = null;
    if (!stationary || button.disabled || !button.contains(document.elementFromPoint(touch.clientX,touch.clientY))) return;
    if (event.cancelable) event.preventDefault();
    activate();
  }, { passive: false });
  button.addEventListener('click', activate);
}

export function createScratchView(dialog, actions) {
  const inspection = dialog.querySelector('.ticket-inspection');
  const drawing = drawingLayers(dialog);
  const { face, coat, dust } = drawing;
  const f = face.getContext('2d');
  const c = coat.getContext('2d');
  const d = dust.getContext('2d');
  const result = dialog.querySelector('#scratch-result');
  const status = dialog.querySelector('#scratch-status');
  const odds = dialog.querySelector('.scratch-odds');
  const meter = dialog.querySelector('.scratch-meter');
  const collect = dialog.querySelector('#ticket-collect');
  const reveal = dialog.querySelector('#ticket-reveal');
  let current;
  let bits;
  let pointer = null;
  let last;
  let cursor;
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

  function erase(cell) {
    const [x, y] = boundsOf(Math.floor(cell / PANEL_CELLS));
    const index = cell % PANEL_CELLS;
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.fillRect(x + index % GRID_COLUMNS * CELL, y + Math.floor(index / GRID_COLUMNS) * CELL, CELL, CELL);
    c.restore();
  }

  function updateResult() {
    const percentages = panelCounts(bits).map(count => Math.floor(count * 100 / PANEL_CELLS) + '%');
    const text = 'Panels ' + percentages.slice(0,3).join(' · ') + ' / ' + percentages.slice(3).join(' · ');
    if (meter.textContent !== text) meter.textContent = text;
    result.hidden = !current.complete;
    collect.hidden = !current.complete;
    reveal.hidden = current.complete;
    if (current.complete) {
      const symbol = winningSymbol(current.symbols);
      result.textContent = current.prize ? `Won ${money(current.prize)} · Three ${SYMBOL_NAMES[symbol]}` : 'No prize';
      collect.textContent = current.prize ? 'Collect ' + money(current.prize) : 'Continue';
    }
  }

  function inspect(ticket) {
    current = ticket;
    bits = readMask(ticket.mask);
    dirty = new Set();
    cursor = { x: WIDTH / 2, y: HEIGHT / 2 };
    inspection.hidden = false;
    const design = TICKETS[ticket.kind];
    dialog.querySelector('#scratch-title').textContent = design.name;
    const paper = dialog.querySelector('.scratch-ticket');
    paper.style.setProperty('--ticket-color', design.color);
    paper.style.setProperty('--ticket-accent', design.accent);
    paper.querySelector('.scratch-banner').replaceChildren(spriteImage(design.art));
    paper.querySelector('.scratch-rules').textContent = money(design.price) + ' · Top prize ' +
      money(design.max) + ' · Match three identical symbols. Scratch all six panels.';
    for (const context of [f,c,d]) context.clearRect(0, 0, WIDTH, HEIGHT);
    ticket.symbols.forEach((symbol, index) => {
      const [x,y] = boundsOf(index);
      f.fillStyle = '#36282d';
      f.fillRect(x - 3, y - 3, GRID_COLUMNS * CELL + 6, GRID_ROWS * CELL + 6);
      pattern(f, x, y, GRID_COLUMNS * CELL, GRID_ROWS * CELL, ticket.id, ['#ded7b7', '#d8cdaa', '#e5ddc2']);
      drawTicketSymbol(f, symbol, x + 24, y + 7, 42, '#3c302f');
      pattern(c, x, y, GRID_COLUMNS * CELL, GRID_ROWS * CELL, ticket.id + index * 3,
        ['#929699', '#909ca1', '#a4b2b4', '#b3b9b3', '#c4cac0']);
      c.fillStyle = '#e2e5db';
      c.fillRect(x + 3, y + 2, GRID_COLUMNS * CELL - 7, 1);
      c.fillStyle = '#8f988f';
      for (let line = 0; line < 4; line++) c.fillRect(x + 5, y + 12 + line * 11, GRID_COLUMNS * CELL - 9, 1);
    });
    for (let cell = 0; cell < PANEL_CELLS * PANEL_COUNT; cell++) if (revealed(bits, cell)) erase(cell);
    odds.replaceChildren();
    appendOdds(odds, design, ticket);
    status.textContent = '';
    updateResult();
  }

  function open() {
    const ticket = actions.getRun()?.tickets[0];
    if (!ticket || dialog.open) return;
    inspect(ticket);
    dialog.showModal();
    (ticket.complete ? collect : coat).focus({ preventScroll: true });
  }

  function point(event) {
    const bounds = coat.getBoundingClientRect();
    return { x: (event.clientX - bounds.left) * WIDTH / bounds.width, y: (event.clientY - bounds.top) * HEIGHT / bounds.height };
  }

  function brush(x, y) {
    for (let panel = 0; panel < PANEL_COUNT; panel++) {
      const [left, top] = boundsOf(panel);
      const first = Math.max(0, Math.floor((x - RADIUS - left) / CELL));
      const right = Math.min(GRID_COLUMNS - 1, Math.floor((x + RADIUS - left) / CELL));
      const rowFirst = Math.max(0, Math.floor((y - RADIUS - top) / CELL));
      const bottom = Math.min(GRID_ROWS - 1, Math.floor((y + RADIUS - top) / CELL));
      for (let row = rowFirst; row <= bottom; row++) {
        for (let col = first; col <= right; col++) {
          if (Math.hypot(left + (col + .5) * CELL - x, top + (row + .5) * CELL - y) > RADIUS) continue;
          const cell = panel * PANEL_CELLS + row * GRID_COLUMNS + col;
          if (revealCell(bits, cell)) dirty.add(cell);
        }
      }
    }
  }

  function stroke(next) {
    if (!current || current.complete || !actions.canScratch()) return;
    const from = last ?? next;
    const distance = Math.hypot(next.x - from.x, next.y - from.y);
    const steps = Math.max(1, Math.ceil(distance / 2.5));
    for (let step = 0; step <= steps; step++) {
      const t = step / steps;
      brush(from.x + (next.x - from.x) * t, from.y + (next.y - from.y) * t);
    }
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = RADIUS * 2;
    c.beginPath();
    c.moveTo(from.x, from.y);
    c.lineTo(next.x + .01, next.y + .01);
    c.stroke();
    c.restore();
    last = next;
    if (!dirty.size) return;
    d.clearRect(0, 0, WIDTH, HEIGHT);
    d.fillStyle = '#ebe7cbb0';
    for (let i = 0; i < 9; i++) d.fillRect(Math.round(next.x + (i * 7 % 23) - 11), Math.round(next.y + i * 11 % 19 - 9), 2, 1);
    if (performance.now() - soundAt > 90) {
      soundAt = performance.now();
      actions.sound();
    }
    timer ??= setTimeout(() => { updateResult(); flush(); }, 125);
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
    d.strokeStyle = '#f06a71';
    d.strokeRect(cursor.x - 5, cursor.y - 5, 10, 10);
  });
  scratchControl(reveal, () => {
    if (!current || current.complete || !actions.canScratch()) return;
    for (let i = 0; i < PANEL_CELLS * PANEL_COUNT; i++) if (revealCell(bits, i)) dirty.add(i);
    c.clearRect(0,0,WIDTH,HEIGHT);
    flush();
    if (current.complete) collect.focus({ preventScroll: true });
  });
  scratchControl(collect, () => {
    if (!current?.complete || !actions.collect(current.id)) return;
    current = undefined;
    dialog.close();
    actions.returnToShop();
  });
  scratchControl(dialog.querySelector('#scratch-save-exit'), actions.saveExit);
  scratchControl(dialog.querySelector('[data-close]'), () => {
    flush();
    if (dialog.open) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    flush();
    current = undefined;
    pointer = null;
    last = undefined;
  });
  return { open, flush };
}

function drawingLayers(dialog) {
  const board = dialog.querySelector('.scratch-board');
  const face = board.querySelector('.scratch-symbols');
  const coat = board.querySelector('.scratch-coat');
  const dust = board.querySelector('.scratch-dust');
  face.width = WIDTH;
  face.height = HEIGHT;
  // The foil uses a sharper backing store independently of the pixelated paper.
  const resolution = Math.min(3, Math.max(2, Math.ceil(window.devicePixelRatio || 1)));
  for (const layer of [coat,dust]) {
    layer.width = WIDTH * resolution;
    layer.height = HEIGHT * resolution;
    layer.getContext('2d').scale(resolution,resolution);
  }
  return { face, coat, dust };
}
