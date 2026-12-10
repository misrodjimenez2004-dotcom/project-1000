export const BUSINESSES = [
  { name: 'Lemonade Stand', price: 100, income: 1_000, art: 'lemonade' },
  { name: 'Gumball Machine', price: 500, income: 5_000, art: 'gumball' },
  { name: 'Vending Machine', price: 2_500, income: 30_000, art: 'vending' },
  { name: 'Food Truck', price: 15_000, income: 200_000, art: 'truck' },
  { name: 'Laundromat', price: 100_000, income: 1_500_000, art: 'laundry' },
  { name: 'Restaurant', price: 750_000, income: 12_000_000, art: 'restaurant' },
  { name: 'Factory', price: 5_000_000, income: 85_000_000, art: 'factory' },
  { name: 'Corporation', price: 35_000_000, income: 650_000_000, art: 'corporation' }
];

export const MICRO_PER_CENT = 10_000;
export const MAX_BUSINESS_LEVEL = 10;
const costGrowth = { numerator: 9n, denominator: 5n };
const incomeGrowth = { numerator: 3, denominator: 2 };

// Rates use a shared denominator so even the highest level's fractions are exact.
export const RATE_SCALE = incomeGrowth.denominator ** (MAX_BUSINESS_LEVEL - 1);
export const ACCRUAL_SCALE = RATE_SCALE * 1_000_000;

export function costAt(business, level) {
  const exponent = BigInt(level);
  const numerator = BigInt(business.price) * costGrowth.numerator ** exponent;
  const denominator = costGrowth.denominator ** exponent;
  return Number((2n * numerator + denominator) / (2n * denominator));
}

export function incomeAt(business, level) {
  if (!level) return 0;
  return business.income * incomeGrowth.numerator ** (level - 1) *
    incomeGrowth.denominator ** (MAX_BUSINESS_LEVEL - level);
}

export function passiveRate(run) {
  return BUSINESSES.reduce((total, business, index) => total + incomeAt(business, run.businessLevels[index]), 0);
}

export function revealBusinesses(run) {
  BUSINESSES.forEach((business, index) => {
    if (run.lifetime >= business.price * MICRO_PER_CENT / 2) run.businessUnlocked[index] = true;
  });
}

export function buyBusiness(run, index, expectedLevel) {
  const business = BUSINESSES[index];
  const level = run.businessLevels[index];
  if (!run.days || !business || !run.businessUnlocked[index] || level !== expectedLevel || level >= MAX_BUSINESS_LEVEL) return false;
  const cost = costAt(business, level) * MICRO_PER_CENT;
  if (run.balance < cost) return false;
  run.balance -= cost;
  run.businessLevels[index] += 1;
  return true;
}
