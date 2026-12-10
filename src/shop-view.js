import { money } from './run.js';
import { PACKET_PRICE, UPGRADES } from './shop.js';

const description = 'Everything you probably should have known before pressing that button.';

export function renderShop(dialog, run, actions) {
  const category = dialog.dataset.category;
  dialog.querySelector('#shop-balance').textContent = money(run.cents);
  dialog.querySelectorAll('[data-category]').forEach(button =>
    button.setAttribute('aria-pressed', String(button.dataset.category === category)));

  const container = dialog.querySelector('#shop-item');
  container.replaceChildren();
  const title = document.createElement('h3');
  const details = document.createElement('p');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'control buy';
  container.append(title, details);

  if (category === 'information') {
    title.textContent = 'Information Packet';
    if (run.packetOwned) {
      details.textContent = 'Purchased';
      button.textContent = 'Read packet';
      button.addEventListener('click', actions.read);
    } else {
      details.textContent = description;
      button.textContent = 'Buy · ' + money(PACKET_PRICE);
      button.disabled = run.cents < PACKET_PRICE;
      button.addEventListener('click', actions.buyPacket);
    }
  } else {
    const level = run.upgradeLevel;
    const upgrade = UPGRADES[level];
    if (!upgrade) {
      title.textContent = 'Fully upgraded';
      details.textContent = money(run.payout) + ' per press';
      return;
    }
    title.textContent = upgrade.name;
    details.textContent = money(run.payout) + ' → ' + money(upgrade.payout) + ' per press';
    button.textContent = 'Buy · ' + money(upgrade.price);
    button.disabled = run.cents < upgrade.price;
    button.addEventListener('click', () => actions.buyUpgrade(level));
  }
  container.append(button);
}

export function populatePacket(dialog) {
  dialog.innerHTML = `
    <header class="panel-heading">
      <h2 id="notice-title">NOTICE OF IMPENDING ANNIHILATION</h2>
      <button type="button" class="control close-panel" data-close aria-label="Close Information Packet" autofocus>×</button>
    </header>
    <p>If you are reading this, you have likely already made several questionable decisions.</p>
    <p>A nuclear catastrophe will occur when the countdown reaches zero.</p>
    <p>The red button generates money. Unfortunately, each press also advances the countdown by one day.</p>
    <p>Time will continue passing regardless of your actions.</p>
    <p>Your objective is to accumulate $1,000,000 and purchase evacuation before the countdown expires.</p>
    <p>Additional income opportunities are available through the shop. Spend wisely.</p>
    <p>Good luck. You will need it.</p>
    <p>Information packet purchases are non-refundable.</p>
  `;
}
