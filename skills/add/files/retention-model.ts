"use client";

export interface RetentionCohort {
  /** The month they joined, "2026-03". */
  month: string;
  /** How many were still there each month after joining; the first number is everyone who joined. */
  active: number[];
}

/** Rounded to one decimal, the way shares are shown, so differences read off the screen are the ones given. */
export const oneDecimal = (v: number) => Math.round(v * 10 + Math.sign(v) * 1e-9) / 10;

/** The share still there after `month` months in percent, or null when it hasn't happened yet or nobody joined. */
export function retained(cohort: RetentionCohort, month: number): number | null {
  const joined = cohort.active[0] ?? 0, now = cohort.active[month];
  return joined > 0 && now != null ? (now / joined) * 100 : null;
}

/**
 * Every cohort old enough to have reached a month, counted together: their people still there over their people who
 * joined. Not an average of percentages, which would let a tiny cohort weigh as much as a large one.
 */
export function retainedTogether(cohorts: RetentionCohort[], month: number): { joined: number; active: number; share: number } | null {
  const old = cohorts.filter((c) => c.active[month] != null);
  const joined = old.reduce((s, c) => s + (c.active[0] ?? 0), 0);
  const active = old.reduce((s, c) => s + c.active[month]!, 0);
  return joined > 0 ? { joined, active, share: (active / joined) * 100 } : null;
}

/** Four round cut points, in percent, that split the shares into five color steps; the first and last step are open. */
export function shareCuts(shares: number[]): [number, number, number, number] {
  if (!shares.length) return [20, 40, 60, 80];
  const lo = Math.min(...shares), hi = Math.max(...shares), fifth = (hi - lo) / 5;
  const step = [1, 2, 5, 10, 15, 20].reduce((a, b) => (Math.abs(b - fifth) < Math.abs(a - fifth) ? b : a));
  const round = step >= 5 ? 5 : 1;
  // Centered on the data, and never past 100%.
  const first = Math.max(1, Math.min(99 - step * 3, Math.round(((lo + hi) / 2 - step * 1.5) / round) * round));
  return [0, 1, 2, 3].map((i) => first + step * i) as [number, number, number, number];
}
export const shareStep = (share: number, cuts: readonly number[]) => 1 + cuts.filter((c) => share >= c).length;

export interface RetentionGap {
  month: number;
  a: number;
  b: number;
  /** a minus b, in percentage points, from the rounded shares. */
  points: number;
}

/** Two cohorts month by month for as long as both have lived. */
export function retentionGaps(a: RetentionCohort, b: RetentionCohort): RetentionGap[] {
  const out: RetentionGap[] = [];
  for (let month = 0; month < Math.min(a.active.length, b.active.length); month++) {
    const x = retained(a, month), y = retained(b, month);
    if (x === null || y === null) continue;
    out.push({ month, a: oneDecimal(x), b: oneDecimal(y), points: oneDecimal(oneDecimal(x) - oneDecimal(y)) });
  }
  return out;
}
