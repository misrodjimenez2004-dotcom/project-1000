export const PACKET_PRICE = 10;
export const START_PAYOUT = 1;

export const UPGRADES = [
  { name: 'Copper Wiring', price: 10, payout: 2 },
  { name: 'Improved Contact', price: 50, payout: 5 },
  { name: 'Reinforced Circuit', price: 200, payout: 12 },
  { name: 'Power Amplifier', price: 1_000, payout: 35 },
  { name: 'Silver Circuit', price: 3_500, payout: 100 },
  { name: 'Voltage Booster', price: 10_000, payout: 300 },
  { name: 'Gold Circuit', price: 35_000, payout: 1_000 },
  { name: 'Industrial Amplifier', price: 120_000, payout: 3_500 },
  { name: 'Superconductor', price: 500_000, payout: 15_000 },
  { name: 'Quantum Circuit', price: 2_000_000, payout: 65_000 },
  { name: 'Nuclear Cell', price: 10_000_000, payout: 300_000 },
  { name: 'Ultimate Button', price: 50_000_000, payout: 1_500_000 }
];

export function payoutAt(level) {
  return level === 0 ? START_PAYOUT : UPGRADES[level - 1]?.payout;
}

export function buyPacket(run) {
  if (!run.days || run.packetOwned || run.cents < PACKET_PRICE) return false;
  run.cents -= PACKET_PRICE;
  run.packetOwned = true;
  return true;
}

export function buyUpgrade(run, expectedLevel) {
  const upgrade = UPGRADES[run.upgradeLevel];
  if (!run.days || run.upgradeLevel !== expectedLevel || !upgrade || run.cents < upgrade.price) return false;
  run.cents -= upgrade.price;
  run.upgradeLevel += 1;
  run.payout = upgrade.payout;
  return true;
}
