import { toMicros } from './currency.js';
import { newTicket, TICKETS } from './tickets.js';

export const PACKET_PRICE = 10;
export const START_PAYOUT = 1;

export const UPGRADES = [
  { name: 'Copper Wiring', price: 10, payout: 2, art: 'wire', description: 'Braided copper leads with insulated terminals.' },
  { name: 'Improved Contact', price: 50, payout: 5, art: 'contact', description: 'A spring-loaded contact with a clean strike.' },
  { name: 'Reinforced Circuit', price: 200, payout: 12, art: 'reinforced', description: 'A braced board with thicker conductive traces.' },
  { name: 'Power Amplifier', price: 1_000, payout: 35, art: 'amplifier', description: 'A heat-sink amplifier for a stronger pulse.' },
  { name: 'Silver Circuit', price: 3_500, payout: 100, art: 'silver', description: 'A silver-plated board with low-resistance traces.' },
  { name: 'Voltage Booster', price: 10_000, payout: 300, art: 'booster', description: 'A twin-coil module that steps up voltage.' },
  { name: 'Gold Circuit', price: 35_000, payout: 1_000, art: 'gold', description: 'Gold contacts on a high-grade control board.' },
  { name: 'Industrial Amplifier', price: 120_000, payout: 3_500, art: 'industrial', description: 'A rugged amplifier built for continuous service.' },
  { name: 'Superconductor', price: 500_000, payout: 15_000, art: 'conductor', description: 'A sealed superconducting loop in a cooled housing.' },
  { name: 'Quantum Circuit', price: 2_000_000, payout: 65_000, art: 'quantum', description: 'A suspended core on an isolated circuit board.' },
  { name: 'Nuclear Cell', price: 10_000_000, payout: 300_000, art: 'cell', description: 'A sealed high-density power cell.' },
  { name: 'Ultimate Button', price: 50_000_000, payout: 1_500_000, art: 'ultimate', description: 'An integrated control module with precision contacts.' },
  { name: 'Fusion Core', price: 75_000_000, payout: 2_500_000, art: 'fusion', description: 'An enclosed ring of sustained fusion plasma.' },
  { name: 'Plasma Chamber', price: 120_000_000, payout: 4_500_000, art: 'plasma', description: 'A reinforced vessel with charged plasma channels.' },
  { name: 'Antimatter Cell', price: 200_000_000, payout: 8_000_000, art: 'antimatter', description: 'An isolated cell held by opposing magnetic fields.' },
  { name: 'Quantum Reactor', price: 350_000_000, payout: 15_000_000, art: 'reactor', description: 'A stacked reaction chamber with synchronized coils.' },
  { name: 'Dark Matter Core', price: 600_000_000, payout: 27_500_000, art: 'dark', description: 'A shielded core built around an absorbent center.' },
  { name: 'Singularity Engine', price: 1_000_000_000, payout: 50_000_000, art: 'singularity', description: 'A suspended singularity in a reinforced gimbal.' },
  { name: 'Temporal Circuit', price: 1_800_000_000, payout: 90_000_000, art: 'temporal', description: 'A clocked circuit with a precision phase regulator.' },
  { name: 'Void Amplifier', price: 3_000_000_000, payout: 160_000_000, art: 'void', description: 'A horn array for amplifying an unstable field.' },
  { name: 'Reality Processor', price: 5_000_000_000, payout: 300_000_000, art: 'reality', description: 'A gridded processor with a suspended lattice.' },
  { name: 'Infinity Core', price: 8_500_000_000, payout: 550_000_000, art: 'infinity', description: 'Two coupled cores in a continuous induction loop.' },
  { name: 'Omega Reactor', price: 15_000_000_000, payout: 1_000_000_000, art: 'omega', description: 'A split reactor with a ceramic containment ring.' },
  { name: 'The Final Button', price: 25_000_000_000, payout: 2_000_000_000, art: 'final', description: 'A complete experimental assembly with a red industrial cap.' }
];

export function payoutAt(level) {
  return level === 0 ? START_PAYOUT : UPGRADES[level - 1]?.payout;
}

export const PACKET = {
  name: 'Information Packet', price: PACKET_PRICE, art: 'packet',
  description: 'Everything you probably should have known before pressing that button.'
};

export function deliveryProduct(delivery) {
  if (delivery.type === 'ticket') return TICKETS[delivery.kind];
  return delivery.type === 'packet' ? PACKET : UPGRADES[delivery.level];
}

export function placeOrder(run, type, expectedLevel) {
  if (!run.days || (type !== 'ticket' && run.deliveries.some(delivery => delivery.type === type))) return false;
  if (type === 'ticket') {
    const product = TICKETS[expectedLevel];
    if (!product || run.balance < toMicros(product.price) || !Number.isSafeInteger(run.nextTicketId + 1)) return false;
    const ticket = newTicket(run.nextTicketId++, expectedLevel);
    run.balance -= toMicros(product.price);
    run.tickets.push(ticket);
    run.deliveries.push({ type, kind: expectedLevel, ticketId: ticket.id, opened: false });
    return true;
  }
  if (type === 'packet' && run.packetOwned) return false;
  if (type === 'upgrade' && run.upgradeLevel !== expectedLevel) return false;
  if (type !== 'packet' && type !== 'upgrade') return false;
  const delivery = type === 'packet' ? { type, opened: false } : { type, level: expectedLevel, opened: false };
  const product = deliveryProduct(delivery);
  if (!product || run.balance < toMicros(product.price)) return false;
  run.balance -= toMicros(product.price);
  run.deliveries.push(delivery);
  return true;
}

export function openDelivery(run) {
  const delivery = run.deliveries[0];
  if (!run.days || !delivery || delivery.opened) return false;
  delivery.opened = true;
  return true;
}

export function collectDelivery(run) {
  const delivery = run.deliveries[0];
  if (!run.days || !delivery?.opened) return false;
  if (delivery.type === 'packet') {
    run.packetOwned = true;
  } else if (delivery.type === 'ticket') {
    const ticket = run.tickets.find(item => item.id === delivery.ticketId);
    if (!ticket || ticket.received) return false;
    ticket.received = true;
  } else {
    run.upgradeLevel += 1;
    run.payout = UPGRADES[delivery.level].payout;
  }
  run.deliveries.shift();
  return true;
}
