import './style.css';
import { advance, balanceCents, DAY_MS, earn, money, newRun, playtime, press, SAVE_MS } from './run.js';
import { saveStore, SLOT_COUNT, SLOT_PREFIX } from './storage.js';
import { bindAudioSettings, mechanicalClick, packageSound, scratchSound, titleAmbience } from './audio.js';
import { createRoom } from './room.js';
import { collectDelivery, deliveryProduct, openDelivery, placeOrder } from './shop.js';
import { buyBusiness } from './business.js';
import { populatePacket } from './packet-view.js';
import { createPhone } from './phone.js';
import { spriteImage } from './sprites.js';
import { createScratchView } from './scratch-view.js';
import { collectTicket, commitScratch } from './tickets.js';
import { buyPosition, sellPosition } from './market.js';
import { drawTitle } from './title-art.js';
import { toMicros } from './currency.js';

const app = document.querySelector('#app');
const slots = document.querySelector('#slots');
const menu = document.querySelector('#menu');
const ending = document.querySelector('#ending');
const settings = document.querySelector('#settings');
const phoneDialog = document.querySelector('#phone');
const delivery = document.querySelector('#delivery');
const deliveryButton = document.querySelector('#delivery-button');
const collectButton = document.querySelector('#parcel-collect');
const parcelVisual = delivery.querySelector('.parcel-visual');
const parcelStatus = document.querySelector('#parcel-status');
const packet = document.querySelector('#packet');
const settingsButton = document.querySelector('#settings-button');
const phoneButton = document.querySelector('#phone-button');
const packetButton = document.querySelector('#packet-button');
const settingsStatus = document.querySelector('#settings-status');

const front = document.querySelector('#front');
const studio = document.querySelector('#studio');
const audio = document.querySelector('#audio-settings');
const scratchDialog = document.querySelector('#scratch');
const dialogs = [settings, phoneDialog, delivery, packet, scratchDialog, audio];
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
let phoneLifted = false;

const phone = createPhone(phoneDialog, phoneButton, {
  getRun: () => active?.run,
  lift(lifted) {
    phoneLifted = lifted;
    if (active) updateDisplay();
  },
  order(type, level) {
    if (transact(run => placeOrder(run, type, level), phone.message)) {
      if (type === 'ticket') {
        phone.open(true);
        scratch.open();
        return;
      }
      packageSound('thud');
      phone.refresh(active.run, true);
      phone.message('Order confirmed · Delivered', true);
    }
  },
  resumeTicket() {
    if (checkTime()) scratch.open();
  },
  marketBuy(index, cents) {
    if (transact(run => buyPosition(run, index, cents), phone.message)) phone.message();
  },
  marketSell() {
    const credit = (run, amount, profit) => {
      run.balance += amount;
      run.lifetime += profit;
    };
    if (transact(run => sellPosition(run, credit), phone.message)) phone.message();
  },
  business(index, level) {
    if (transact(run => buyBusiness(run, index, level), phone.message)) {
      phone.refresh(active.run, true);
      phone.message(level ? 'Business upgraded' : 'Business purchased');
    }
  }
});

const scratch = createScratchView(scratchDialog, {
  getRun: () => active?.run,
  canScratch: () => Boolean(active?.run.days && !suspended && !document.hidden && scratchDialog.open),
  save(id, cells, paused) {
    if (!transact(run => commitScratch(run, id, cells), showError, paused)) return null;
    return active.run.tickets[0];
  },
  collect(id) {
    return transact(run => collectTicket(run, id, (state, cents) => earn(state, toMicros(cents))), showError);
  },
  returnToShop: () => phone.open(true),
  saveExit,
  sound: scratchSound
});

function showError(message = '') {
  error.textContent = message;
  error.hidden = !message;
}

function view(name) {
  app.dataset.view = name;
  app.hidden = name === 'title';
  front.hidden = name !== 'title' || !studio.hidden;
  titleAmbience(name === 'title' || name === 'menu');
  menu.hidden = name !== 'menu';
  ending.hidden = name !== 'ending';
  const playing = name === 'play';
  if (!playing) {
    phone.forceClose();
    dialogs.forEach(dialog => { if (dialog.open) dialog.close(); });
  }
  settingsButton.hidden = !playing;
  button.hidden = !playing || !room;
  phoneButton.hidden = button.hidden;
  deliveryButton.hidden = button.hidden || !active?.run.deliveries.length;
  packetButton.hidden = button.hidden || !active?.run.packetOwned;
  document.querySelector('#room').setAttribute('aria-label', name === 'play' ?
    `${active.run.days} days, ${money(balanceCents(active.run))}` : 'Chamber');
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
      run ? `${money(balanceCents(run))} · ${run.days.toLocaleString('en-US')} days · ${playtime(run.playMs)}` : 'Empty';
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

function save(run = active.run) {
  try {
    active.raw = store().write(active.slot, run, active.raw);
    lastSavedPlaytime = run.playMs;
    showError();
    return true;
  } catch (failure) {
    showError(failure.message === 'Save changed in another tab' ? 'This slot changed in another tab.' : 'Save failed. Check that browser storage is available.');
    return false;
  }
}

function updateDisplay() {
  const { days, upgradeLevel, packetOwned, deliveries, phaseMs } = active.run;
  const cents = balanceCents(active.run);
  room?.show(days, cents, upgradeLevel, packetOwned, deliveries, phoneLifted);
  room?.outside(phaseMs);
  const playing = app.dataset.view === 'play' && room;
  packetButton.hidden = !playing || !packetOwned;
  deliveryButton.hidden = !playing || !deliveries.length;
  deliveryButton.setAttribute('aria-label', deliveries.length > 1 ? 'Packages' : 'Package');
  document.querySelector('#room').setAttribute('aria-label', `${days} days, ${money(cents)}`);
  phone.refresh(active.run);
}

function openSlot(slot) {
  if (active) return;
  showError();
  try {
    const existing = store().snapshot(slot);
    const run = existing.run ?? newRun();
    const raw = existing.run ? existing.raw : store().write(slot, run, existing.raw);
    active = { slot, run, raw };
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
    resumeScratch();
  }
}

function resumeScratch() {
  if (!room || app.dataset.view !== 'play' || !active?.run.days || !active.run.tickets.length) return;
  phone.open(true);
  scratch.open();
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
  const cents = balanceCents(active.run);
  const marketTicks = active.run.position?.ticks;
  if (scratchDialog.open && active.run.days === 1 && active.run.remainder + elapsed >= DAY_MS) scratch.flush(true);
  advance(active.run, elapsed);
  room?.outside(active.run.phaseMs);
  const marketChanged = marketTicks !== active.run.position?.ticks;
  if (active.run.days && (marketChanged || active.run.days !== days || active.run.playMs - lastSavedPlaytime >= SAVE_MS)) {
    if (!save()) lastSavedPlaytime = active.run.playMs;
  }
  if (active.run.days !== days || balanceCents(active.run) !== cents) updateDisplay();
  else if (marketChanged) phone.refresh(active.run);
  if (!active.run.days) finish();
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
  scratch.flush(true);
  sample();
  stopClock();
  if (active) save();
}

function goToMenu() {
  stopClock();
  active = null;
  room?.resetButton();
  view('menu');
  room?.show(1000, 0n);
  room?.outside(0);
  renderSlots();
  slots.querySelector('button')?.focus();
}

function checkTime() {
  if (!active?.run.days || document.hidden || suspended) return false;
  sample();
  return active.run.days > 0;
}

button.addEventListener('click', () => {
  if (dialogs.some(dialog => dialog.open) || !transact(run => { press(run); return true; }, showError)) return;
  mechanicalClick();
  room.depress();
  if (!active.run.days) finish();
});

function notice(element, message = '') {
  element.textContent = message;
  element.hidden = !message;
}

function openPacket() {
  if (!checkTime() || !active.run.packetOwned || packet.open) return;
  populatePacket(packet);
  packet.showModal();
}

function transact(operation, reportError, paused = false) {
  if (paused ? !active?.run.days : !checkTime()) return false;
  const run = structuredClone(active.run);
  if (!operation(run)) return false;
  if (!save(run)) {
    reportError(error.textContent);
    return false;
  }
  active.run = run;
  updateDisplay();
  return true;
}

function showParcel(opening) {
  const order = active.run.deliveries[0];
  const item = deliveryProduct(order);
  delivery.querySelector('#delivery-title').textContent = item.name;
  notice(parcelStatus);
  collectButton.textContent = order.type === 'upgrade' ? 'Install upgrade' : 'Collect packet';
  collectButton.disabled = opening;
  const opened = spriteImage('parcel:4', 'parcel-box');
  const product = spriteImage(item.art, 'parcel-product');
  parcelVisual.replaceChildren(opened, product);
  delivery.showModal();

  if (!opening) return;
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 360;
  opened.animate([{ opacity: 0 }, { opacity: 0 }], { duration });
  const frames = [];
  for (let index = 0; index < 4; index++) {
    const image = spriteImage('parcel:' + index, 'parcel-box parcel-frame');
    frames.push(image);
    parcelVisual.append(image);
    image.animate([{ opacity: 1 }, { opacity: 1 }], {
      delay: index * duration / 4, duration: duration / 4
    });
  }
  // Once the flaps are open, bring the purchased sprite up from the box.
  product.animate([{ opacity: 0, transform: 'translate(-50%,20%) scale(.58)' },
    { opacity: 1, transform: 'translate(-50%,-34%) scale(1)' }], {
    delay: duration, duration: 150, fill: 'both', easing: 'ease-out'
  }).finished.then(() => {
    if (delivery.open && parcelVisual.contains(product)) {
      collectButton.disabled = false;
      collectButton.focus();
    }
    frames.forEach(frame => frame.remove());
  }).catch(() => {});
}

deliveryButton.addEventListener('click', () => {
  if (!checkTime() || delivery.open || !active.run.deliveries.length) return;
  if (active.run.deliveries[0].opened) {
    showParcel(false);
  } else if (transact(openDelivery, message => notice(parcelStatus, message))) {
    packageSound('open');
    showParcel(true);
  }
});
collectButton.addEventListener('click', () => {
  if (collectButton.disabled || !delivery.open) return;
  const type = active?.run.deliveries[0]?.type;
  if (transact(collectDelivery, message => notice(parcelStatus, message))) {
    delivery.close();
    if (type === 'upgrade') {
      room.install();
      packageSound('thud');
    }
    if (!deliveryButton.hidden) deliveryButton.focus();
    else if (!packetButton.hidden) packetButton.focus();
    else phoneButton.focus();
  }
});

settingsButton.addEventListener('click', () => {
  if (!checkTime() || settings.open) return;
  notice(settingsStatus);
  settings.showModal();
});
phoneButton.addEventListener('click', () => {
  if (checkTime()) phone.open();
});
packetButton.addEventListener('click', openPacket);
dialogs.forEach(dialog => dialog.addEventListener('click', event => {
  if (dialog !== scratchDialog && event.target.closest('[data-close]')) dialog.close();
}));
scratchDialog.addEventListener('cancel', () => scratch.flush());
packet.addEventListener('close', () => {
  if (!packet.open) {
    packet.replaceChildren();
    if (app.dataset.view === 'play' && !dialogs.some(dialog => dialog.open)) packetButton.focus();
  }
});

document.querySelector('#save-game').addEventListener('click', () => {
  if (checkTime()) notice(settingsStatus, save() ? 'Game saved' : error.textContent);
});
function saveExit() {
  scratch.flush();
  if (!checkTime()) return;
  if (save()) goToMenu();
  else notice(settingsStatus, error.textContent);
}
document.querySelector('#save-exit').addEventListener('click', saveExit);
document.querySelector('#start-game').addEventListener('click', () => {
  titleAmbience(true, true);
  view('menu');
  renderSlots();
  slots.querySelector('button')?.focus();
});
document.querySelector('#return-title').addEventListener('click', () => {
  view('title');
  document.querySelector('#start-game').focus();
});
document.querySelector('#title-settings').addEventListener('click', () => {
  titleAmbience(true, true);
  audio.showModal();
});
document.querySelector('#game-audio').addEventListener('click', () => audio.showModal());
bindAudioSettings(audio);
drawTitle(document.querySelector('#title-art'));
function showTitle() {
  studio.hidden = true;
  view('title');
}
if (matchMedia('(prefers-reduced-motion: reduce)').matches) showTitle();
else {
  studio.querySelector('span').addEventListener('animationend', showTitle, { once: true });
  setTimeout(() => { if (!studio.hidden) showTitle(); }, 2900);
}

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
  resumeScratch();
});


if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(error => {
    console.warn('Service worker registration failed', error);
  });
}
