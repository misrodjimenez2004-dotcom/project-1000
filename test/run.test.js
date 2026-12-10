import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, balanceCents, DAY_MS, earn, money, newRun, playtime, press } from '../src/run.js';
import { saveStore, SLOT_PREFIX } from '../src/storage.js';
import { UPGRADES, placeOrder, openDelivery, collectDelivery } from '../src/shop.js';
import {
  BUSINESSES, buyBusiness, costAt, incomeAt, MAX_BUSINESS_LEVEL, RATE_SCALE
} from '../src/business.js';

import { toMicros } from '../src/currency.js';
import { collectTicket, commitScratch, DRAW_WEIGHT, MASK_SIZE, newTicket, PANEL_CELLS, PANEL_COUNT, prizeAt, readMask, revealed, TICKETS, winningSymbol } from '../src/tickets.js';

import { advanceMarket, buyPosition, COMPANIES, MARKET_TICK, PAR, parseStake, positionValue, sellPosition } from '../src/market.js';

function fakeStorage() {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key)
  };
}

test('presses add the installed payout and remove one day', () => {
  const run = newRun();
  for (let count = 0; count < 100; count++) press(run);
  assert.equal(run.days, 900);
  assert.equal(money(balanceCents(run)), '$1.00');
  for (let count = 0; count < 1000; count++) press(run);
  assert.equal(run.days, 0);
  assert.equal(run.balance, 10_000_000n);
  assert.equal(run.lifetime, run.balance);
});

test('countdown carries partial days and active earnings stop exactly at zero', () => {
  const run = { ...newRun(), days: 2 };
  run.businessLevels[0] = 1;
  advance(run, 59_450);
  press(run);
  assert.equal(run.days, 1);
  assert.equal(run.remainder, 59_450);
  advance(run, 5000);
  assert.equal(run.days, 0);
  assert.equal(run.remainder, 0);
  assert.equal(run.balance, 70_000n);
  assert.equal(playtime(run.playMs), '00:01:00');
  advance(run, DAY_MS);
  assert.equal(run.balance, 70_000n);
  assert.equal(placeOrder(run, 'packet'), false);
  assert.equal(buyBusiness(run, 0, 1), false);
});

test('Phase 1 and Phase 2 slots migrate, preserving installed upgrades and ownership', () => {
  const legacy = { cents: 87, days: 789, remainder: 12_345.5, playMs: 312_345.5 };
  const storage = fakeStorage();
  const store = saveStore(storage);
  storage.setItem(SLOT_PREFIX + 1, JSON.stringify({ version: 1, run: legacy }));
  storage.setItem(SLOT_PREFIX + 2, JSON.stringify({ version: 2, run: { ...legacy, upgradeLevel: 2, payout: 5, packetOwned: true } }));
  const first = store.read(1);
  const second = store.read(2);
  assert.equal(first.balance, 870_000n);
  assert.equal(first.lifetime, first.balance);
  assert.equal(first.days, legacy.days);
  assert.equal(first.playMs, legacy.playMs);
  assert.equal(first.remainder, legacy.remainder);
  assert.equal(first.payout, 1);
  assert.equal(second.balance, first.balance);
  assert.equal(second.lifetime, 1_570_000n);
  assert.equal(second.payout, 5);
  assert.equal(second.packetOwned, true);
  assert.equal(second.upgradeLevel, 2);
  assert.deepEqual(second.deliveries, []);
  assert.equal(store.read(3), null);
  store.write(2, second);
  assert.equal(JSON.parse(storage.getItem(SLOT_PREFIX + 2)).version, 5);
  store.remove(1);
  assert.equal(store.read(1), null);
  assert.deepEqual(store.read(2), second);
});

test('paid deliveries survive reload in order, including opened packages', () => {
  const storage = fakeStorage();
  const store = saveStore(storage);
  let run = { ...newRun(), balance: 200_000n, lifetime: 200_000n };
  assert.equal(placeOrder(run, 'packet'), true);
  assert.equal(placeOrder(run, 'packet'), false);
  assert.equal(placeOrder(run, 'upgrade', 1), false);
  assert.equal(placeOrder(run, 'upgrade', 0), true);
  assert.equal(placeOrder(run, 'upgrade', 0), false);
  assert.equal(run.balance, 0n);
  assert.equal(run.packetOwned, false);
  assert.equal(run.payout, 1);
  assert.equal(collectDelivery(run), false);
  store.write(1, run);
  run = store.read(1);
  assert.deepEqual(run.deliveries, [{ type: 'packet', opened: false }, { type: 'upgrade', level: 0, opened: false }]);
  assert.equal(openDelivery(run), true);
  store.write(1, run);
  run = store.read(1);
  assert.equal(run.deliveries[0].opened, true);
  assert.equal(openDelivery(run), false);
  assert.equal(collectDelivery(run), true);
  assert.equal(run.packetOwned, true);
  assert.equal(placeOrder(run, 'packet'), false);
  assert.equal(openDelivery(run), true);
  assert.equal(collectDelivery(run), true);
  assert.equal(run.payout, 2);
  assert.equal(run.balance, 0n);
  assert.deepEqual(run.deliveries, []);
  assert.equal(collectDelivery(run), false);
});

test('all twenty-four sequential orders keep their prices and apply only on installation', () => {
  const run = { ...newRun(), balance: 10_000_000_000_000_000_001n };
  const ladder = [
    [10, 2], [50, 5], [200, 12], [1_000, 35], [3_500, 100], [10_000, 300],
    [35_000, 1_000], [120_000, 3_500], [500_000, 15_000], [2_000_000, 65_000],
    [10_000_000, 300_000], [50_000_000, 1_500_000],
    [75_000_000, 2_500_000], [120_000_000, 4_500_000], [200_000_000, 8_000_000],
    [350_000_000, 15_000_000], [600_000_000, 27_500_000], [1_000_000_000, 50_000_000],
    [1_800_000_000, 90_000_000], [3_000_000_000, 160_000_000], [5_000_000_000, 300_000_000],
    [8_500_000_000, 550_000_000], [15_000_000_000, 1_000_000_000], [25_000_000_000, 2_000_000_000]
  ];
  assert.deepEqual(UPGRADES.map(({ price, payout }) => [price, payout]), ladder);
  for (const [level, [price, payout]] of ladder.entries()) {
    const before = run.balance;
    const installed = run.payout;
    assert.equal(placeOrder(run, 'upgrade', level), true);
    assert.equal(run.balance, before - toMicros(price));
    assert.equal(run.payout, installed);
    assert.equal(openDelivery(run), true);
    assert.equal(run.payout, installed);
    assert.equal(collectDelivery(run), true);
    assert.equal(run.payout, payout);
  }
  assert.equal(placeOrder(run, 'upgrade', 24), false);
});

test('business upgrades preserve prices, rates, and level cap', () => {
  const run = newRun();
  for (let i = 0; i < 250; i++) press(run);
  assert.equal(buyBusiness(run, 1, 0), false);
  assert.equal(buyBusiness(run, 0, 0), true);
  assert.equal(run.balance, 1_500_000n);
  assert.equal(run.lifetime, 2_500_000n);
  assert.equal(costAt(BUSINESSES[0], 1), 180);
  assert.equal(costAt(BUSINESSES[0], 3), 583);
  assert.equal(incomeAt(BUSINESSES[0], 2), 1500 * RATE_SCALE);
  assert.equal(buyBusiness(run, 0, 1), false);
  run.balance += 1_000_000_000_000_000n;
  for (let level = 1; level < MAX_BUSINESS_LEVEL; level++) assert.equal(buyBusiness(run, 0, level), true);
  assert.equal(buyBusiness(run, 0, MAX_BUSINESS_LEVEL), false);
});

test('fixed-point passive accrual preserves fractional income and is independent of frame partitioning', () => {
  const initial = newRun();
  initial.businessLevels[0] = 1;
  const chunked = structuredClone(initial);
  advance(initial, 8_001.251);
  for (let i = 0; i < 8001; i++) advance(chunked, 1);
  advance(chunked, .251);
  assert.deepEqual(chunked, initial);
  assert.equal(initial.balance, 8_001n);
  assert.equal(balanceCents(initial), 0n);
  assert.ok(initial.incomeRemainder > 0);
  const store = saveStore(fakeStorage());
  store.write(1, initial);
  const restored = store.read(1);
  advance(restored, 1_998.749);
  assert.equal(restored.balance, 10_000n);
  assert.equal(restored.incomeRemainder, 0);
  assert.equal(restored.lifetime, 10_000n);
  assert.equal(restored.days, 1000);
});

test('city phase follows natural time, survives a whole-day press, and round-trips', () => {
  const run = newRun();
  advance(run, 42_011.125);
  press(run);
  assert.equal(run.days, 999);
  assert.equal(run.phaseMs, 42_011.125);
  advance(run, 18_000);
  assert.equal(run.days, 998);
  assert.equal(run.phaseMs, 11.125);
  const store = saveStore(fakeStorage());
  store.write(1, run);
  assert.deepEqual(store.read(1), run);
});

test('Phase 3 balances, business levels, deliveries and timing migrate without loss', () => {
  const storage = fakeStorage();
  const store = saveStore(storage);
  const old = {
    balance: 8_000_000_000_000_001, lifetime: 8_000_000_000_000_101, incomeRemainder: 713,
    days: 430, remainder: 42_201, playMs: 162_201, packetOwned: true, upgradeLevel: 11,
    payout: 300_000, deliveries: [{ type: 'upgrade', level: 11, opened: true }],
    businessLevels: [2, 3, 1, 0, 0, 0, 0, 0]
  };
  storage.setItem(SLOT_PREFIX + 1, JSON.stringify({ version: 3, run: old }));
  const { raw, run } = store.snapshot(1);
  assert.equal(run.balance, 8_000_000_000_000_001n);
  assert.equal(run.phaseMs, 42_201);
  assert.deepEqual(run.businessLevels, old.businessLevels);
  assert.deepEqual(run.deliveries, old.deliveries);
  assert.equal(run.incomeRemainder, 713);
  const written = store.write(1, run, raw);
  assert.throws(() => store.write(1, run, raw), /another tab/);
  assert.equal(store.snapshot(1).raw, written);
});

test('60,000 draws match all advertised symbol rewards and exact 80 percent RTP', () => {
  for (const [index, design] of TICKETS.entries()) {
    const counts = new Map();
    let sum = 0n;
    for (let roll = 0; roll < DRAW_WEIGHT; roll++) {
      let draw = true;
      const ticket = newTicket(1, index, limit => {
        if (draw) { draw = false; return roll; }
        return (roll * 17 + 11) % limit;
      });
      const prize = prizeAt(index, roll);
      const symbol = winningSymbol(ticket.symbols);
      if (prize) {
        assert.notEqual(symbol, null);
        assert.equal(ticket.symbols.filter(value => value === symbol).length, 3);
        assert.equal(design.wins[symbol].prize, prize);
      } else {
        assert.equal(symbol, null);
        assert.ok(ticket.symbols.every(symbol => ticket.symbols.filter(item => item === symbol).length <= 2));
      }
      counts.set(prize, (counts.get(prize) ?? 0) + 1);
      sum += BigInt(prize);
    }
    for (const entry of design.prizeTable) assert.equal(counts.get(entry.prize), entry.weight);
    assert.equal(sum * 5n, BigInt(design.price) * BigInt(DRAW_WEIGHT) * 4n);
  }
});

test('each of the 36 winning symbol and ticket pairs credits the printed amount', () => {
  const cells = Array.from({length:PANEL_CELLS * PANEL_COUNT}, (_,i)=>i);
  const credit = (state,cents)=>earn(state,toMicros(cents));
  for (const [index,design] of TICKETS.entries()) {
    let firstRoll = design.prizeTable[0].weight;
    for (const outcome of design.wins) {
      let draw = true;
      const ticket = newTicket(1,index,()=> {
        if (!draw) return 0;
        draw = false;
        return firstRoll;
      });
      const run = {...newRun(),tickets:[ticket],nextTicketId:2};
      assert.equal(winningSymbol(ticket.symbols),outcome.symbol);
      assert.equal(commitScratch(run,1,cells),true);
      assert.equal(collectTicket(run,1,credit),true);
      assert.equal(run.balance,toMicros(outcome.prize));
      assert.equal(collectTicket(run,1,credit),false);
      firstRoll += outcome.weight;
    }
  }
});

test('partial tickets survive saves and settlement consumes the ticket and credits once', () => {
  const store = saveStore(fakeStorage());
  const run = { ...newRun(), balance: 10_000_000_000_000_000_001n, lifetime: 10_000_000_000_000_000_001n };
  const win = newTicket(1, 5, limit => limit - 1);
  run.tickets.push(win);
  run.nextTicketId = 2;
  assert.equal(placeOrder(run,'ticket',0),false);
  const credit = (state, cents) => earn(state, toMicros(cents));
  assert.equal(commitScratch(run, 1, [0,1,2]), true);
  store.write(1, run);
  const saved = store.read(1);
  assert.equal(saved.tickets[0].prize, 100_000_000);
  assert.equal(saved.tickets[0].mask.length, MASK_SIZE);
  assert.equal(revealed(readMask(saved.tickets[0].mask), 2), true);
  assert.equal(revealed(readMask(saved.tickets[0].mask), 3), false);
  const cells = Array.from({length:PANEL_CELLS * PANEL_COUNT}, (_,i) => i);
  assert.equal(collectTicket(saved,1,credit),false);
  assert.equal(commitScratch(saved,1,cells.slice(0, PANEL_CELLS * 5)),true);
  assert.equal(saved.tickets[0].complete,false);
  assert.equal(commitScratch(saved,1,cells),true);
  store.write(1,saved);
  const complete = store.read(1);
  assert.equal(complete.balance,saved.balance);
  assert.equal(collectTicket(complete,1,credit),true);
  assert.equal(complete.balance,saved.balance+1_000_000_000_000n);
  assert.equal(collectTicket(complete,1,credit),false);
  assert.deepEqual(complete.tickets,[]);
  complete.tickets.push(newTicket(2,0,() => 0));
  complete.nextTicketId = 3;
  assert.equal(commitScratch(complete,2,cells),true);
  assert.equal(collectTicket(complete,2,credit),true);
  assert.equal(complete.balance,saved.balance+1_000_000_000_000n);
});

test('Phase 4 ticket migration retains prior prizes, scratched cells and physical deliveries', () => {
  const storage = fakeStorage();
  const store = saveStore(storage);
  const phase4 = { ...newRun(), balance: '500000', lifetime: '2000000', nextTicketId: 4,
    tickets: [
      { id:1,kind:0,prize:250,symbols:[3,3,3],mask:'7'+'0'.repeat(230),complete:false,received:true,claimed:false },
      { id:2,kind:0,prize:50,symbols:[2,2,2],mask:'f'.repeat(231),complete:true,received:true,claimed:true },
      { id:3,kind:2,prize:0,symbols:[0,1,0],mask:'0'.repeat(231),complete:false,received:false,claimed:false }
    ], deliveries: [{ type:'ticket',kind:2,ticketId:3,opened:true },{ type:'packet',opened:false }] };
  storage.setItem(SLOT_PREFIX + 1,JSON.stringify({version:4,run:phase4}));
  const restored=store.read(1);
  assert.deepEqual(restored.tickets.map(ticket=>ticket.id),[1,3]);
  assert.equal(restored.tickets[0].prize,250);
  assert.match(restored.tickets[0].mask,/^7/);
  assert.equal(winningSymbol(restored.tickets[0].symbols),3);
  assert.equal(winningSymbol(restored.tickets[1].symbols),null);
  assert.deepEqual(restored.deliveries,[{type:'packet',opened:false}]);
  store.write(1,restored);
  assert.deepEqual(store.read(1),restored);
  assert.equal(restored.balance,500_000n);
});

test('market pauses with the run, serializes deterministic history, and settles only once', () => {
  const cash=toMicros(1_000);
  const credit=(run,value,profit)=>{run.balance+=value;run.lifetime+=profit;};
  const run={...newRun(),balance:cash,lifetime:cash};
  assert.equal(parseStake('123.40'),12_340n);
  assert.equal(parseStake('1.025'),null);
  assert.equal(buyPosition(run,0,0n),false);
  assert.equal(buyPosition(run,0,1_001n),false);
  assert.equal(buyPosition(run,0,300n,()=>8122),true);
  assert.equal(buyPosition(run,1,100n),false);
  assert.equal(run.balance,toMicros(700));
  assert.equal(run.position.multiplier,PAR);
  assert.equal(sellPosition(run,credit),true);
  assert.equal(run.balance,cash);
  assert.equal(sellPosition(run,credit),false);

  const store=saveStore(fakeStorage());
  const seen=new Set();
  for(let seed=100;seed<1100;seed++){
    const model={...newRun(),balance:cash,lifetime:cash};
    buyPosition(model,1,300n,()=>Math.imul(seed,2654435761));
    advance(model,710.5);
    if (!model.position) continue;
    const direction=Math.sign(model.position.multiplier-PAR);
    if (!direction || seen.has(direction)) continue;
    seen.add(direction);
    const settlement = structuredClone(model);
    const proceeds = positionValue(settlement.position);
    assert.equal(sellPosition(settlement,credit),true);
    assert.equal(settlement.balance,toMicros(700)+proceeds);
    assert.equal(settlement.balance>cash,direction>0);
    store.write(1,model);
    const loaded=store.read(1);
    assert.deepEqual(loaded,model);
    advance(model,1200);
    advance(loaded,1200);
    assert.deepEqual(loaded,model);
    if (loaded.position) {
      const value=positionValue(loaded.position);
      assert.equal(sellPosition(loaded,credit),true);
      assert.equal(loaded.balance,toMicros(700)+value);
      assert.equal(sellPosition(loaded,credit),false);
    }
    if(seen.size===2) break;
  }
  assert.deepEqual([...seen].sort(),[-1,1]);
  assert.equal(buyPosition(run,3,300n,()=>1),true);
  advance(run,MARKET_TICK);
  assert.equal(run.marketResult.type,'crash');
  assert.equal(run.marketResult.value,0n);
  assert.equal(run.balance,toMicros(700));
  assert.equal(sellPosition(run,credit),false);
  store.write(1,run);
  assert.deepEqual(store.read(1),run);
  run.days=0;
  advance(run,MARKET_TICK);
  assert.equal(buyPosition(run,0,1n),false);
});

test('20,000 deterministic market simulations include losses, gains and risk-scaled crashes', () => {
  const ranges=[];
  for (const [index,company] of COMPANIES.entries()){
    let crashes=0,gains=0,losses=0,cashouts=0,total=0,movement=0,firstTotal=0,strategyTotal=0;
    for(let seed=1;seed<=5000;seed++){
      const run={...newRun(),balance:10000n,lifetime:10000n};
      buyPosition(run,index,1n,()=>Math.imul(seed,2654435761));
      let firstExit;
      for(let tick=0;tick<90 && run.position;tick++){
        const previous=run.position.multiplier;
        advanceMarket(run,MARKET_TICK);
        const multiplier=run.position?.multiplier ?? 0;
        if (!tick) firstTotal+=multiplier;
        if (firstExit===undefined && (multiplier>=10300 || multiplier<=9700)) firstExit=multiplier;
        if (run.position) movement+=Math.abs(multiplier-previous);
      }
      const value=run.position?.multiplier ?? 0;
      strategyTotal+=firstExit ?? value;
      crashes+=Number(!value);
      gains+=Number(value>PAR);
      losses+=Number(value>0 && value<PAR);
      cashouts+=Number(value>0);
      total+=value;
    }
    ranges.push({crashes,step:movement/cashouts});
    assert.ok(crashes>0 && gains>0 && losses>0);
    assert.ok([total,firstTotal,strategyTotal].every(value=>value/5000/PAR<1));
    console.log(`${company.ticker} 90-tick hold: ${(total/5000/PAR*100).toFixed(2)}% mean value, ${(crashes/50).toFixed(2)}% crash`);
  }
  assert.ok(ranges.every((current,index)=>!index || current.crashes>ranges[index-1].crashes && current.step>ranges[index-1].step));
});

test('the industrial press has visibly distinct drawing layers at every level', async () => {
  const { drawMachine } = await import('../src/machine.js');
  const versions = new Set();
  for (let level = 0; level <= 24; level++) {
    const log = [];
    const noop = () => {};
    const context = {
      fillRect(...args) { log.push([this.fillStyle, ...args].join(',')); },
      moveTo(...args) { log.push('M' + args.join(',')); },
      lineTo(...args) { log.push('L' + args.join(',')); },
      translate(...args) { log.push('T' + args.join(',')); },
      save: noop, restore: noop, beginPath: noop, closePath: noop, clip: noop, fill: noop,
      createLinearGradient() { return { addColorStop(...args) { log.push('G' + args.join(',')); } }; },
      createRadialGradient() { return { addColorStop(...args) { log.push('R' + args.join(',')); } }; }
    };
    drawMachine(context, level);
    const signature = log.join('|');
    assert.ok(!versions.has(signature), 'Visual layer changed at Level ' + level);
    versions.add(signature);
  }
});
