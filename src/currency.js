// BigInt microdollars are exact in memory and serialized as decimal strings.
export const MICRO_PER_CENT = 10_000n;

export function toMicros(cents) {
  return BigInt(cents) * MICRO_PER_CENT;
}

export function money(cents) {
  const value = BigInt(cents);
  return '$' + (value / 100n).toLocaleString('en-US') + '.' + String(value % 100n).padStart(2, '0');
}
