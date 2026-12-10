import './style.css';
import { advance, money, newRun, playtime, press, SAVE_MS } from './run.js';
import { saveStore, SLOT_COUNT } from './storage.js';
import { mechanicalClick } from './audio.js';
import { createRoom } from './room.js';

const app = document.querySelector('#app');
const slots = document.querySelector('#slots');
const menu = document.querySelector('#menu');
const ending = document.querySelector('#ending');
const exit = document.querySelector('#save-exit');
const button = document.querySelector('#room-button');
const error = document.querySelector('#save-error');
const confirm = document.querySelector('#confirm');
const returnMenu = document.querySelector('#return-menu');

let room;
let active;
let frame = null;
let previousTime = null;
let lastSavedPlaytime = 0;
let pendingDeletion;
let suspended = false;

function showError(message = '') {
  error.textContent = message;
  error.hidden = !message;
}

function view(name) {
  app.dataset.view = name;
  menu.hidden = name !== 'menu';
  ending.hidden = name !== 'ending';
  exit.hidden = name !== 'play';
  button.hidden = name !== 'play' || !room;
  document.querySelector('#room').setAttribute('aria-label', name === 'play' ?
    `${active.run.days} days, ${money(active.run.cents)}` : 'Chamber');
}

function store() {
  return saveStore(window.localStorage);
}

function control(label, handler, extraClass = '') {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'control ' + extraClass;
  element.textContent = label;
  element.addEventListener('click', handler);
  return element;
}

function renderSlots() {
  slots.replaceChildren();
  for (let index = 1; index <= SLOT_COUNT; index++) {
    const card = document.createElement('article');
    card.className = 'slot';
    const heading = document.createElement('h3');
    heading.textContent = 'Slot ' + String(index).padStart(2, '0');
    const meta = document.createElement('p');
    let run;
    let unreadable = false;
    try {
      run = store().read(index);
    } catch {
      unreadable = true;
    }
    card.dataset.occupied = String(Boolean(run) || unreadable);
    meta.textContent = unreadable ? 'Save unavailable' :
      run ? `${money(run.cents)} · ${run.days.toLocaleString('en-US')} days · ${playtime(run.playMs)}` : 'Empty';
    card.append(heading, meta);
    const actions = document.createElement('div');
    actions.className = 'slot-actions';
    if (!unreadable) actions.append(control(run ? 'Continue' : 'New run', () => openSlot(index)));
    if (run || unreadable) {
      const remove = control('×', () => {
        pendingDeletion = index;
        confirm.returnValue = 'cancel';
        document.querySelector('#confirm-copy').textContent = `Delete the save in Slot ${String(index).padStart(2, '0')}?`;
        confirm.showModal();
      }, 'delete-slot');
      remove.setAttribute('aria-label', `Delete save in slot ${index}`);
      actions.append(remove);
    }
    card.append(actions);
    slots.append(card);
  }
}

function save() {
  try {
    store().write(active.slot, active.run);
    lastSavedPlaytime = active.run.playMs;
    showError();
    return true;
  } catch {
    showError('Save failed. Check that browser storage is available.');
    return false;
  }
}

function updateDisplay() {
  const { days, cents } = active.run;
  room?.show(days, cents);
  document.querySelector('#room').setAttribute('aria-label', `${days} days, ${money(cents)}`);
}

function openSlot(slot) {
  if (active) return;
  showError();
  try {
    const existing = store().read(slot);
    const run = existing ?? newRun();
    if (!existing) store().write(slot, run);
    active = { slot, run };
  } catch {
    showError('Could not open this save slot.');
    renderSlots();
    return;
  }
  lastSavedPlaytime = active.run.playMs;
  updateDisplay();
  if (active.run.days === 0) {
    view('ending');
    returnMenu.focus();
  } else {
    view('play');
    resumeClock();
  }
}

function stopClock() {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
  previousTime = null;
}

function finish() {
  stopClock();
  save();
  view('ending');
  returnMenu.focus();
}

function sample() {
  if (previousTime === null || !active?.run.days) return;
  const now = performance.now();
  const elapsed = now - previousTime;
  previousTime = now;
  // Browser suspension can leave a long frame gap without a lifecycle event.
  if (elapsed < 0 || elapsed > 1000) return;
  const days = active.run.days;
  advance(active.run, elapsed);
  if (active.run.days !== days) updateDisplay();
  if (!active.run.days) finish();
  else if (active.run.days !== days || active.run.playMs - lastSavedPlaytime >= SAVE_MS) {
    if (!save()) lastSavedPlaytime = active.run.playMs;
  }
}

function tick() {
  frame = null;
  if (document.hidden || suspended || !active?.run.days) {
    stopClock();
    return;
  }
  sample();
  if (previousTime !== null) frame = requestAnimationFrame(tick);
}

function resumeClock() {
  if (frame !== null || document.hidden || suspended || !active?.run.days || !room) return;
  previousTime = performance.now();
  frame = requestAnimationFrame(tick);
}

function pauseClock() {
  sample();
  stopClock();
  if (active) save();
}

function goToMenu() {
  stopClock();
  active = null;
  room?.resetButton();
  room?.show(1000, 0);
  view('menu');
  renderSlots();
  slots.querySelector('button')?.focus();
}

button.addEventListener('click', () => {
  if (!active?.run.days || document.hidden || suspended) return;
  sample();
  if (!active.run.days) return;
  mechanicalClick();
  room.depress();
  press(active.run);
  updateDisplay();
  if (active.run.days) save();
  else finish();
});

exit.addEventListener('click', () => {
  sample();
  if (save()) goToMenu();
});
returnMenu.addEventListener('click', () => {
  if (save()) goToMenu();
});
confirm.addEventListener('close', () => {
  if (confirm.returnValue !== 'delete') return;
  try {
    store().remove(pendingDeletion);
    showError();
    renderSlots();
    slots.children[pendingDeletion - 1]?.querySelector('button')?.focus();
  } catch {
    showError('Could not delete this save.');
  }
});

document.addEventListener('visibilitychange', () => document.hidden ? pauseClock() : resumeClock());
window.addEventListener('pagehide', () => { suspended = true; pauseClock(); });
window.addEventListener('pageshow', () => { suspended = false; resumeClock(); });
document.addEventListener('freeze', () => { suspended = true; pauseClock(); });
document.addEventListener('resume', () => { suspended = false; resumeClock(); });
window.addEventListener('storage', event => {
  if (event.key !== null && !event.key.startsWith('project1000:v1:slot:')) return;
  if (active && (event.key === null || event.key === 'project1000:v1:slot:' + active.slot)) {
    goToMenu();
    showError('This slot changed in another tab.');
  } else if (!active) renderSlots();
});

renderSlots();
createRoom(document.querySelector('#room'), scene => {
  room = scene;
  if (active) updateDisplay();
  view(app.dataset.view);
  resumeClock();
});
