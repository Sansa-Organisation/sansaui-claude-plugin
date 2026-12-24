"use client";

/**
 * Sums people can check by hand. Amounts are added as whole numbers of their smallest unit (cents, say), never as
 * decimals, so every subtotal shown adds up to the total shown. Plain functions, no React.
 */

/** The most decimals any amount uses, up to `max`: 2 for 19.99, 0 when all are whole. */
export function decimalsOf(values: Iterable<number>, max = 2): number {
  let most = 0;
  for (const v of values) {
    while (most < max && Number.isFinite(v) && Math.abs(v * 10 ** most - Math.round(v * 10 ** most)) > 1e-6) most++;
    if (most >= max) break;
  }
  return most;
}

/** An amount in whole units of its last decimal. Rounds half away from zero, as money is rounded. */
export const toUnits = (v: number, decimals: number) => {
  const scaled = Math.abs(v) * 10 ** decimals;
  // 1.005 * 100 is 100.49999999999999: nudge by less than any real difference before rounding.
  return Math.sign(v) * Math.round(scaled + scaled * 1e-12) || 0;
};
export const fromUnits = (units: number, decimals: number) => units / 10 ** decimals;

/** A formatter that always shows exactly `decimals`, as currency when one is given. */
export const exactFormat = (locale: string, decimals: number, currency?: string) => {
  const f = new Intl.NumberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals, ...(currency ? { style: "currency" as const, currency } : {}) });
  return (v: number) => f.format(v);
};
