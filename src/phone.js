import { balanceCents, money } from './run.js';
import { BUSINESSES, costAt, incomeAt, MAX_BUSINESS_LEVEL, passiveRate, RATE_SCALE } from './business.js';
import { PACKET, UPGRADES } from './shop.js';
import { spriteImage } from './sprites.js';
import { appendOdds } from './scratch-view.js';
import { mountMarket } from './market-view.js';
import { TICKETS } from './tickets.js';

const APPS = [
  { id: 'buy-it', name: 'Buy It', render: renderShop },
  { id: 'side-hustle', name: 'Side Hustle', render: renderBusinesses },
  { id: 'stocks', name: 'Stocks', render: renderStocks }
];

const rateFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 6
});

function incomeText(rate) {
  return rateFormatter.format(rate / RATE_SCALE / 1_000_000) + '/s';
}

function recovery(cost, additionalRate) {
  const seconds = Math.ceil(cost * 10_000 * RATE_SCALE / additionalRate);
  if (seconds < 60) return seconds + ' sec';
  const minutes = Math.ceil(seconds / 60);
  return minutes < 60 ? minutes + ' min' :
    Math.floor(minutes / 60) + ' hr ' + minutes % 60 + ' min';
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function action(label, handler, price) {
  const button = element('button', 'phone-action', label);
  button.type = 'button';
  if (price !== undefined) {
    button.dataset.cost = price;
    button.dataset.label = label;
  }
  button.addEventListener('click', handler);
  return button;
}

function heading(title, art, text, wallet = true) {
  const header = element('header', 'app-heading');
  const body = element('div');
  body.append(element('h2', 'pixel-text', title));
  if (text) body.append(element('p', 'phone-subhead', text));
  if (wallet) body.append(element('p', 'wallet', ''));
  header.append(spriteImage('app:' + art), body);
  return header;
}

function productCard(item) {
  const card = element('article', 'phone-card');
  const body = element('div', 'card-body');
  body.append(element('h3', '', item.name));
  card.append(spriteImage(item.art, 'product-sprite'), body);
  return { card, body };
}

const SHOP_TABS = ['Button Upgrades', 'Scratch-Offs', 'Packs'];

function offer(body, run, type, index, item, actions) {
  const ordered = run.deliveries.some(delivery => delivery.type === type && (
    type === 'packet' || (type === 'upgrade' ? delivery.level === index : delivery.kind === index)
  ));
  const installed = type === 'upgrade' && run.upgradeLevel > index;
  const collected = type === 'packet' && run.packetOwned;
  const locked = type === 'upgrade' && run.upgradeLevel < index;
  const message = installed ? 'Installed' : collected ? 'Collected' :
    ordered && type !== 'ticket' ? 'Ordered · On desk' : locked ? 'Previous upgrade required' : '';
  if (message) {
    body.append(element('p', 'listing-state', message));
    if (locked) {
      const button = action('Locked', () => {});
      button.disabled = true;
      body.append(button);
    }
    return;
  }
  if (type === 'ticket' && run.tickets.length) {
    const resume = run.tickets[0].kind === index;
    const button = action(resume ? 'Resume ticket' : 'Ticket in progress', actions.resumeTicket);
    button.disabled = !resume;
    body.append(button);
  } else {
    const verb = type === 'ticket' ? 'Buy' : 'Order';
    body.append(action(verb + ' · ' + money(item.price), () => actions.order(type, index), item.price));
  }
  if (ordered) body.append(element('p', 'listing-state', 'Orders on desk'));
}

function renderShop(content, run, actions, tab, chooseTab) {
  const header = heading('Buy It', 'buy-it');
  const tabs = element('div', 'shop-tabs');
  tabs.setAttribute('role', 'group');
  tabs.setAttribute('aria-label', 'Buy It categories');
  for (const [index, label] of SHOP_TABS.entries()) {
    const button = action(label, () => chooseTab(index));
    button.setAttribute('aria-pressed', String(index === tab));
    tabs.append(button);
  }
  header.append(tabs);
  content.append(header);
  if (tab === 2) {
    const soon = element('div', 'stocks-screen');
    soon.append(spriteImage('foil'), element('h3', 'pixel-text', 'Coming Soon'));
    content.append(soon);
    return;
  }

  const offers = tab === 0 ? [{ type: 'packet', index: 0, item: PACKET },
    ...UPGRADES.map((item, index) => ({ type: 'upgrade', index, item }))] :
    TICKETS.map((item, index) => ({ type: 'ticket', index, item }));
  for (const { type, index, item } of offers) {
    const { card, body } = productCard(item);
    body.append(element('p', 'listing-price', money(item.price)));
    if (type === 'ticket') {
      body.append(element('p', 'listing-rate', 'Top prize ' + money(item.max)),
        element('p', 'listing-copy', 'Match three symbols.'));
      appendOdds(body, item);
    } else {
      body.append(element('p', 'listing-copy', item.description));
    }
    if (type === 'upgrade') {
      const before = index ? UPGRADES[index - 1].payout : 1;
      body.append(element('p', 'listing-rate', money(before) + ' → ' + money(item.payout) + ' per press'));
    }
    offer(body, run, type, index, item, actions);
    content.append(card);
  }
}

function renderBusinesses(content, run, actions) {
  content.append(heading('Side Hustle', 'side-hustle', incomeText(passiveRate(run)) + ' total'));
  BUSINESSES.forEach((business, index) => {
    const level = run.businessLevels[index];
    const { card, body } = productCard({ ...business, art: 'business:' + business.art });
    const current = incomeAt(business, level);
    body.append(element('p', 'listing-state', level ? 'Owned · Level ' + level : 'Unowned · Level 0'));
    body.append(element('p', 'listing-rate', incomeText(current) + ' current'));
    if (level === MAX_BUSINESS_LEVEL) {
      body.append(element('p', 'listing-copy', 'Maximum level reached'));
    } else {
      const next = incomeAt(business, level + 1);
      const cost = costAt(business, level);
      body.append(element('p', 'listing-price', (level ? 'Upgrade ' : 'Price ') + money(cost)));
      body.append(element('p', 'listing-rate', incomeText(next) + ' at Level ' + (level + 1)));
      body.append(element('p', 'listing-copy', 'Est. payback ' + recovery(cost, next - current)));
      body.append(action((level ? 'Upgrade · ' : 'Purchase · ') + money(cost), () => actions.business(index, level), cost));
    }
    content.append(card);
  });
}

function renderStocks(content, run, actions) {
  content.append(heading('Stocks', 'stocks'));
  return mountMarket(content, actions);
}

export function createPhone(dialog, deskButton, actions) {
  const content = dialog.querySelector('#phone-content');
  const frame = dialog.querySelector('.phone-body');
  const status = dialog.querySelector('#phone-message');
  const clock = dialog.querySelector('#phone-time');
  const homeButton = dialog.querySelector('#phone-home');
  let currentApp;
  let animation;
  let closing = false;
  let tab = 0;
  let lastBalance;
  let refreshApp;

  function message(text = '', ordered = false) {
    status.hidden = !text;
    status.textContent = text;
    status.classList.remove('order-confirmed');
    if (ordered) {
      void status.offsetWidth;
      status.classList.add('order-confirmed');
    }
  }

  function refresh(run, force = false) {
    if (!dialog.open || !run) return;
    const minutes = Math.floor(run.playMs / 60_000);
    const time = String((8 + Math.floor(minutes / 60)) % 24).padStart(2, '0') +
      ':' + String(minutes % 60).padStart(2, '0');
    if (clock.textContent !== time) clock.textContent = time;
    if (!currentApp) return;
    if (force) {
      const scroll = content.scrollTop;
      content.replaceChildren();
      refreshApp = currentApp.render(content, run, actions, tab, index => {
        if (tab === index) return;
        tab = index;
        message();
        content.scrollTop = 0;
        refresh(actions.getRun(), true);
        content.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
      });
      content.scrollTop = scroll;
      lastBalance = undefined;
    }
    refreshApp?.(run);
    const balance = balanceCents(run);
    if (balance === lastBalance) return;
    lastBalance = balance;
    const wallet = content.querySelector('.wallet');
    const cash = (currentApp.id === 'stocks' ? 'Available cash · ' : '') + money(balance);
    if (wallet && wallet.textContent !== cash) wallet.textContent = cash;
    for (const button of content.querySelectorAll('[data-cost]')) {
      const disabled = balance < BigInt(button.dataset.cost);
      if (button.disabled !== disabled || !button.dataset.initialized) {
        button.disabled = disabled;
        button.textContent = disabled ? 'Insufficient funds' : button.dataset.label;
        button.dataset.initialized = 'true';
      }
    }
  }

  function home(focus = false) {
    currentApp = null;
    content.dataset.screen = 'home';
    content.scrollTop = 0;
    content.replaceChildren();
    message();
    const apps = element('div', 'phone-launcher');
    for (const app of APPS) {
      const launch = action(app.name, () => {
        currentApp = app;
        tab = 0;
        content.dataset.screen = app.id;
        message();
        content.scrollTop = 0;
        refresh(actions.getRun(), true);
        const title = content.querySelector('h2');
        title.tabIndex = -1;
        title.focus({ preventScroll: true });
      });
      launch.className = 'launch-app';
      launch.prepend(spriteImage('app:' + app.id));
      apps.append(launch);
    }
    content.append(apps);
    if (focus) apps.querySelector('button')?.focus();
  }

  function transition(opening) {
    const target = frame.getBoundingClientRect();
    const source = deskButton.getBoundingClientRect();
    const x = source.x + source.width / 2 - target.x - target.width / 2;
    const y = source.y + source.height / 2 - target.y - target.height / 2;
    const scale = Math.max(.06, Math.min(.24, source.width * .76 / target.width));
    const desk = { transform: `translate(${x}px,${y}px) rotate(21deg) scale(${scale})`, opacity: .78 };
    const held = { transform: 'none', opacity: 1 };
    return frame.animate(opening ? [desk, held] : [held, desk], {
      duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 290,
      easing: opening ? 'cubic-bezier(.17,.76,.28,1)' : 'cubic-bezier(.65,0,.8,.25)',
      fill: 'both'
    });
  }

  function open(shop = false) {
    if (!dialog.open) {
      home();
      dialog.showModal();
      actions.lift(true);
      animation = transition(true);
    }
    if (shop) {
      currentApp = APPS[0];
      tab = 1;
      content.dataset.screen = currentApp.id;
      content.scrollTop = 0;
      message();
      refresh(actions.getRun(), true);
    } else refresh(actions.getRun());
  }

  function forceClose() {
    animation?.cancel();
    closing = false;
    if (!dialog.open) return;
    dialog.close();
    actions.lift(false);
  }

  async function close() {
    if (!dialog.open || closing) return;
    closing = true;
    animation?.cancel();
    animation = transition(false);
    try {
      await animation.finished;
      forceClose();
    } catch {
      // A game-over or navigation can interrupt the return animation.
    }
  }

  dialog.querySelector('#phone-down').addEventListener('click', close);
  homeButton.addEventListener('click', () => home(true));
  dialog.addEventListener('cancel', event => { event.preventDefault(); void close(); });
  return { open, forceClose, refresh, message };
}
