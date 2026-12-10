import './style.css';
import { advance, money, newRun, playtime, press, SAVE_MS } from './run.js';
import { saveStore, SLOT_COUNT, SLOT_PREFIX } from './storage.js';
import { mechanicalClick } from './audio.js';
import { createRoom } from './room.js';
import { buyPacket, buyUpgrade } from './shop.js';
import { populatePacket, renderShop } from './shop-view.js';

const app = document.querySelector('#app');
const slots = document.querySelector('#slots');
const menu = document.querySelector('#menu');
const ending = document.querySelector('#ending');
const settings = document.querySelector('#settings');
const shop = document.querySelector('#shop');
const packet = document.querySelector('#packet');
const settingsButton = document.querySelector('#settings-button');
const shopButton = document.querySelector('#shop-button');
const packetButton = document.querySelector('#packet-button');
const settingsStatus = document.querySelector('#settings-status');
const shopStatus = document.querySelector('#shop-status');

const dialogs = [settings, shop, packet];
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
  const playing = name === 'play';
  if (!playing) dialogs.forEach(dialog => { if (dialog.open) dialog.close(); });
  settingsButton.hidden = !playing;
  button.hidden = !playing || !room;
  shopButton.hidden = button.hidden;
  packetButton.hidden = button.hidden || !active?.run.packetOwned;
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
  const { days, cents, upgradeLevel, packetOwned } = active.run;
  room?.show(days, cents, upgradeLevel, packetOwned);
  packetButton.hidden = app.dataset.view !== 'play' || !room || !packetOwned;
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

function checkTime() {
  if (!active?.run.days || document.hidden || suspended) return false;
  sample();
  return active.run.days > 0;
}

button.addEventListener('click', () => {
  if (dialogs.some(dialog => dialog.open) || !checkTime()) return;
  mechanicalClick();
  room.depress();
  press(active.run);
  updateDisplay();
  if (active.run.days) save();
  else finish();
});

function notice(element, message = '') {
  element.textContent = message;
  element.hidden = !message;
}

function openPacket() {
  if (!checkTime() || !active.run.packetOwned || packet.open) return;
  if (shop.open) shop.close();
  populatePacket(packet);
  packet.showModal();
}

function purchase(operation, expectedLevel) {
  if (!checkTime() || !operation(active.run, expectedLevel)) return;
  const saved = save();
  updateDisplay();
  refreshShop();
  shop.querySelector('[aria-pressed="true"]')?.focus();
  notice(shopStatus, saved ? 'Purchased' : error.textContent);
}

function refreshShop() {
  renderShop(shop, active.run, {
    read: openPacket,
    buyPacket: () => purchase(buyPacket),
    buyUpgrade: level => purchase(buyUpgrade, level)
  });
}

settingsButton.addEventListener('click', () => {
  if (!checkTime() || settings.open) return;
  notice(settingsStatus);
  settings.showModal();
});
shopButton.addEventListener('click', () => {
  if (!checkTime() || shop.open) return;
  shop.dataset.category = 'information';
  notice(shopStatus);
  refreshShop();
  shop.showModal();
});
packetButton.addEventListener('click', openPacket);

shop.querySelectorAll('[data-category]').forEach(tab => tab.addEventListener('click', () => {
  if (!checkTime()) return;
  shop.dataset.category = tab.dataset.category;
  notice(shopStatus);
  refreshShop();
}));
dialogs.forEach(dialog => dialog.addEventListener('click', event => {
  if (event.target.closest('[data-close]')) dialog.close();
}));
packet.addEventListener('close', () => {
  if (!packet.open) {
    packet.replaceChildren();
    if (app.dataset.view === 'play' && !dialogs.some(dialog => dialog.open)) packetButton.focus();
  }
});

document.querySelector('#save-game').addEventListener('click', () => {
  if (checkTime()) notice(settingsStatus, save() ? 'Game saved' : error.textContent);
});
document.querySelector('#save-exit').addEventListener('click', () => {
  if (!checkTime()) return;
  if (save()) goToMenu();
  else notice(settingsStatus, error.textContent);
});

for (const eventName of ['contextmenu', 'dragstart', 'selectstart']) {
  app.addEventListener(eventName, event => {
    if (app.dataset.view === 'menu' ||
      event.target.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
    event.preventDefault();
  });
}
button.addEventListener('keydown', event => {
  if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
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
  if (event.key !== null && !event.key.startsWith(SLOT_PREFIX)) return;
  if (active && (event.key === null || event.key === SLOT_PREFIX + active.slot)) {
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


if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(error => {
    console.warn('Service worker registration failed', error);
  });
}
