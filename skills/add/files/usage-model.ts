"use client";

/**
 * The usage forecast, stated so it can be checked by hand:
 *  - each day ahead is the average of the same weekday over the last four weeks;
 *  - the range holds 8 in 10 outcomes, going by how far those days strayed from their weekday's average. It counts
 *    both the days to come and how sure the averages are, so it widens with every day ahead.
 */

/** Half the width of an 80% range, in standard deviations. */
const Z80 = 1.2816;

export interface ForecastDay {
  /** Usage since the period started, at the end of the day. */
  low: number;
  mid: number;
  high: number;
  /** What the day itself is expected to use. */
  day: number;
}

export interface ForecastInput {
  /** Usage per day, oldest first, without gaps, up to and including today. */
  daily: number[];
  /** Used since the period started, today included. */
  used: number;
  /** Days left in the period after today. */
  left: number;
  /** A change in usage from tomorrow on: 0.2 for a fifth more, -0.5 for half. */
  change?: number;
  /** How many days back to learn from. Default 28. */
  window?: number;
}

export function forecastUsage({ daily, used, left, change = 0, window = 28 }: ForecastInput): ForecastDay[] {
  const n = daily.length, from = Math.max(0, n - window), seen = daily.slice(from);
  if (!seen.length || left <= 0) return [];
  // With under two weeks there is no telling weekdays apart: every day counts the same.
  const cycle = seen.length >= 14 ? 7 : 1;
  const sums = new Array<number>(cycle).fill(0), counts = new Array<number>(cycle).fill(0);
  seen.forEach((v, i) => {
    const w = (from + i) % cycle;
    sums[w]! += v;
    counts[w]!++;
  });
  const mean = sums.map((s, w) => s / counts[w]!);
  const squares = seen.reduce((s, v, i) => s + (v - mean[(from + i) % cycle]!) ** 2, 0);
  const spread = Math.sqrt(squares / Math.max(1, seen.length - cycle));
  const scale = Math.max(0, 1 + change);

  const ahead = new Array<number>(cycle).fill(0);
  let mid = used, low = used;
  return Array.from({ length: left }, (_, i) => {
    const w = (n + i) % cycle, day = mean[w]! * scale;
    ahead[w]!++;
    mid += day;
    const unsure = Math.sqrt(i + 1 + ahead.reduce((s, c, k) => s + (c * c) / counts[k]!, 0));
    const reach = Z80 * spread * scale * unsure;
    // Usage only ever adds up: the low end never falls.
    low = Math.max(low, mid - reach);
    return { low, mid, high: mid + reach, day };
  });
}

/** The first day a running total is at or over the limit, or null. */
export function limitDay(totals: number[], limit: number): number | null {
  const i = totals.findIndex((v) => v >= limit);
  return i < 0 ? null : i;
}

/** The change in usage from tomorrow that lands the middle forecast exactly on the limit; null when nothing is left to change. */
export function changeToFit(input: ForecastInput, limit: number): number | null {
  const plain = forecastUsage({ ...input, change: 0 });
  const rest = plain.length ? plain[plain.length - 1]!.mid - input.used : 0;
  return rest > 0 ? (limit - input.used) / rest - 1 : null;
}

export interface UsagePrice {
  /** The plan itself, for the period. */
  base: number;
  /** What usage over the limit costs: `price` for every `per`. */
  overage: { price: number; per: number };
}

export interface UsageBill {
  /** Whole units over the limit. */
  over: number;
  base: number;
  overage: number;
  /** base plus overage, to the cent. */
  total: number;
}

/** The bill at a total. Overage is rounded to the cent once, and the total is the sum of the two amounts shown. */
export function billAt(total: number, limit: number, { base, overage }: UsagePrice): UsageBill {
  const over = Math.max(0, Math.round(total) - limit);
  const cents = Math.round((over / overage.per) * overage.price * 100), baseCents = Math.round(base * 100);
  return { over, base: baseCents / 100, overage: cents / 100, total: (baseCents + cents) / 100 };
}
