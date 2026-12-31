/** Rounds to 2 decimals without the 1.005 style drift of plain Math.round. */
export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Sum of weight x saved unit price. The only place a fee is ever calculated. */
export function calculateFee(items: { weight: number; unitPrice: number }[]) {
  return round2(items.reduce((sum, i) => sum + i.weight * i.unitPrice, 0));
}

/** Compares weights in hundredths of a kg so 0.1 + 0.2 equals 0.3. */
export const sameWeight = (a: number, b: number) => Math.round(a * 100) === Math.round(b * 100);
