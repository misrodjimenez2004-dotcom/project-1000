import { balanceCents, money } from './run.js';
import { COMPANIES, MARKET_TICK, PAR, parseStake, positionValue } from './market.js';
import { spriteImage } from './sprites.js';

const signedMoney = micros => (micros < 0n ? '−' : '+') + money((micros < 0n ? -micros : micros) / 10_000n);
const multiplier = value => (value / PAR).toFixed(4).replace(/0{1,2}$/, '') + '×';

function graph(ctx, history, animated) {
  const width = 330, height = 122;
  const left = 44, top = 11, right = width - 11, bottom = height - 22;
  const min = Math.min(PAR - 100, ...history) - Math.min(...history) * .003;
  const max = Math.max(PAR + 100, ...history) + 30;
  const mapY = value => bottom - (value - min) / (max - min) * (bottom - top);
  const mapX = index => left + (right - left) * index / Math.max(12, history.length - 1);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#131b26';
  ctx.fillRect(0, 0, width, height);
  ctx.font = '11px monospace';
  ctx.textBaseline = 'middle';
  for (let line = 0; line < 4; line++) {
    const value = min + (max - min) * line / 3;
    const y = mapY(value);
    ctx.fillStyle = '#344656';
    ctx.fillRect(left, Math.round(y), right - left, 1);
    ctx.fillStyle = '#bad0de';
    ctx.fillText((Math.max(0, value) / PAR).toFixed(max - min < 500 ? 3 : 2) + 'x', 2, y);
  }
  const base = mapY(PAR);
  ctx.setLineDash([3,4]);
  ctx.strokeStyle = '#708899';
  ctx.beginPath();
  ctx.moveTo(left,base);
  ctx.lineTo(right,base);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 2;
  for (let i = 1; i < history.length; i++) {
    const value = history[i];
    const previous = history[i - 1];
    const last = i === history.length - 1;
    const factor = last ? animated : 1;
    ctx.strokeStyle = value >= previous ? '#89d7a5' : '#ef8a82';
    ctx.beginPath();
    ctx.moveTo(mapX(i - 1), mapY(previous));
    ctx.lineTo(mapX(i - 1 + factor), mapY(previous + (value - previous) * factor));
    ctx.stroke();
  }
  const index = Math.max(0, history.length - 1);
  const current = history[index];
  const before = history[Math.max(0, index - 1)];
  const dotX = mapX(index ? index - 1 + animated : 0);
  const dotY = mapY(before + (current - before) * animated);
  ctx.fillStyle = '#d7f0e4';
  ctx.fillRect(dotX - 2, dotY - 2, 4, 4);
  ctx.fillStyle = '#bad0de';
  ctx.fillText('Earlier', left, height - 9);
  ctx.fillText('Latest', right - 39, height - 9);
}

export function mountMarket(container, actions) {
  const root = document.createElement('section');
  root.className = 'market';
  root.innerHTML = `
    <div class="market-company"></div>
    <div class="market-company-list" role="group" aria-label="Companies"></div>
    <canvas class="market-chart" width="330" height="122" role="img" aria-label="Price multiplier over time"></canvas>
    <dl class="market-data">
      <div><dt>Multiplier</dt><dd data-readout="multiplier"></dd></div>
      <div><dt>Position value</dt><dd data-readout="value"></dd></div>
      <div><dt>Profit / loss</dt><dd data-readout="profit"></dd></div>
      <div><dt>Change</dt><dd data-readout="change"></dd></div>
    </dl>
    <p class="market-result" role="status" hidden></p>
    <form class="market-trade">
      <label for="market-stake">Investment amount</label>
      <div class="market-amount"><span aria-hidden="true">$</span><input id="market-stake" inputmode="decimal" type="text"
        maxlength="36" autocomplete="off" placeholder="0.00"></div>
      <div class="market-shortcuts" role="group" aria-label="Amount shortcuts"></div>
      <div class="market-actions">
        <button type="submit" class="phone-action" id="market-buy">Buy</button>
        <button type="button" class="phone-action" id="market-sell">Sell</button>
      </div>
    </form>
  `;
  container.append(root);
  const chart = root.querySelector('canvas');
  const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  chart.width = Math.round(330 * dpr);
  chart.height = Math.round(122 * dpr);
  const ctx = chart.getContext('2d');
  ctx.scale(chart.width / 330, chart.height / 122);
  const amount = root.querySelector('input');
  const buy = root.querySelector('#market-buy');
  const sell = root.querySelector('#market-sell');
  const result = root.querySelector('.market-result');
  const company = root.querySelector('.market-company');
  const metrics = Object.fromEntries([...root.querySelectorAll('[data-readout]')].map(el => [el.dataset.readout, el]));
  const buttons = [];
  let selected = actions.getRun().position?.company ?? actions.getRun().marketResult?.company ?? 0;
  let displayed = -1;
  let lastTicks;
  let lastType;
  let lastPosition;
  let frame;

  function animate(history, moving) {
    cancelAnimationFrame(frame);
    if (!moving || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      graph(ctx, history, 1);
      return;
    }
    const start = performance.now();
    function draw(now) {
      if (!root.isConnected) return;
      const ratio = Math.min(1, (now - start) / (MARKET_TICK * .66));
      graph(ctx, history, ratio);
      if (ratio < 1) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  }

  function refresh(run) {
    const live = run.position;
    if (live) selected = live.company;
    const latest = live ?? (run.marketResult?.company === selected ? run.marketResult : null);
    const definition = COMPANIES[selected];
    if (selected !== displayed) {
      displayed = selected;
      const image = spriteImage('company:' + definition.ticker);
      const heading = document.createElement('h3');
      heading.textContent = definition.name + ' · ' + definition.ticker;
      const volatility = document.createElement('p');
      volatility.textContent = definition.volatility + ' volatility';
      const words = document.createElement('div');
      words.append(heading, volatility);
      company.replaceChildren(image, words);
      company.style.setProperty('--stock-accent', definition.accent);
    }
    const stake = parseStake(amount.value);
    const cash = balanceCents(run);
    amount.disabled = Boolean(live);
    buy.disabled = !run.days || Boolean(live) || !stake || stake > cash;
    sell.disabled = !run.days || !live;
    buttons.forEach((button, index) => {
      button.disabled = Boolean(live);
      button.setAttribute('aria-pressed', String(index === selected));
    });
    for (const button of root.querySelectorAll('.market-shortcuts button')) button.disabled = Boolean(live);
    if (latest === lastPosition && latest?.ticks === lastTicks && latest?.type === lastType) return;
    const value = latest ? positionValue(latest) : 0n;
    const profit = latest ? value - latest.invested : 0n;
    const percent = latest ? (latest.multiplier - PAR) / 100 : 0;
    metrics.multiplier.textContent = multiplier(latest?.multiplier ?? PAR);
    metrics.value.textContent = money(value / 10_000n);
    metrics.profit.textContent = latest ? signedMoney(profit) : '—';
    metrics.change.textContent = latest ? (percent > 0 ? '+' : '') + percent.toFixed(2) + '%' : '—';
    metrics.profit.dataset.loss = String(profit < 0n);
    metrics.change.dataset.loss = String(profit < 0n);
    result.hidden = !latest?.type;
    const text = latest?.type === 'crash' ? 'Market crash · Position lost' :
      latest?.type === 'sold' ? 'Sold for ' + money(latest.value / 10_000n) : '';
    if (result.textContent !== text) result.textContent = text;
    animate(latest?.history ?? [PAR], Boolean(live && latest.ticks));
    lastPosition = latest;
    lastTicks = latest?.ticks;
    lastType = latest?.type;
  }

  COMPANIES.forEach(({ ticker }, index) => {
    const button = document.createElement('button');
    button.className = 'phone-action';
    button.type = 'button';
    button.textContent = ticker;
    button.addEventListener('click', () => {
      if (actions.getRun().position) return;
      selected = index;
      refresh(actions.getRun());
    });
    buttons.push(button);
    root.querySelector('.market-company-list').append(button);
  });
  for (const percent of [25,50,75,100]) {
    const button = document.createElement('button');
    button.className = 'phone-action';
    button.type = 'button';
    button.textContent = percent + '%';
    button.addEventListener('click', () => {
      const cents = balanceCents(actions.getRun()) * BigInt(percent) / 100n;
      amount.value = (cents / 100n).toString() + '.' + String(cents % 100n).padStart(2,'0');
      refresh(actions.getRun());
    });
    root.querySelector('.market-shortcuts').append(button);
  }
  amount.addEventListener('input', () => refresh(actions.getRun()));
  root.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    if (!buy.disabled) actions.marketBuy(selected, parseStake(amount.value));
  });
  sell.addEventListener('click', () => { if (!sell.disabled) actions.marketSell(); });
  refresh(actions.getRun());
  return refresh;
}
