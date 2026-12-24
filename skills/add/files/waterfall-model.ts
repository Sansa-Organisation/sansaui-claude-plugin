"use client";

import { decimalsOf, fromUnits, toUnits } from "./exact";

export interface RevenueAccount {
  id: string;
  name: string;
  /** A quieter word after the name, such as the plan. */
  note?: string;
  /** Recurring revenue at the end of each month, one amount per month, 0 while the account is not a customer. */
  revenue: number[];
}

export type RevenueStep = "opening" | "new" | "expansion" | "contraction" | "churn" | "closing";

export interface RevenueMove {
  id: string;
  name: string;
  note?: string;
  before: number;
  after: number;
  /** What the account adds to its bar: its change, or all it pays in the opening and closing bars. */
  amount: number;
  /** Was a customer once, left, and came back this month. */
  returned?: boolean;
}

export interface RevenueBar {
  step: RevenueStep;
  /** Where the bar starts and ends on the axis. Opening and closing start at 0. */
  from: number;
  to: number;
  /** Signed: contraction and churn are below zero. */
  value: number;
  /** Largest first. */
  accounts: RevenueMove[];
}

export interface RevenueMonth {
  /** Always six, in order: opening, new, expansion, contraction, churn, closing. */
  bars: RevenueBar[];
  change: number;
  /** What last month's customers pay now, as a share of what they paid: above 1 when expansion beats losses. */
  retention: number | null;
}

/** The decimals every amount is kept to: the most any account uses, up to cents. */
export const revenueDecimals = (accounts: RevenueAccount[]) => decimalsOf(accounts.flatMap((a) => a.revenue));

/**
 * One month's movements. Every account lands in exactly one movement, so opening plus the four movements is closing to
 * the cent, and each bar is the sum of the accounts listed behind it. `month` is an index from 1; the month before it
 * is the opening.
 */
export function revenueMonth(accounts: RevenueAccount[], month: number, decimals = revenueDecimals(accounts)): RevenueMonth {
  const lists: Record<RevenueStep, (RevenueMove & { units: number })[]> = { opening: [], new: [], expansion: [], contraction: [], churn: [], closing: [] };
  for (const a of accounts) {
    const was = toUnits(a.revenue[month - 1] ?? 0, decimals), is = toUnits(a.revenue[month] ?? 0, decimals);
    const move = (units: number, returned?: boolean) => ({ id: a.id, name: a.name, note: a.note, before: fromUnits(was, decimals), after: fromUnits(is, decimals), amount: fromUnits(units, decimals), units, ...(returned ? { returned } : {}) });
    if (was) lists.opening.push(move(was));
    if (is) lists.closing.push(move(is));
    if (was === is) continue;
    if (!was) lists.new.push(move(is, a.revenue.slice(0, month - 1).some((v) => v > 0)));
    else if (!is) lists.churn.push(move(-was));
    else lists[is > was ? "expansion" : "contraction"].push(move(is - was));
  }
  const sum = (s: RevenueStep) => lists[s].reduce((t, m) => t + m.units, 0);
  const opening = sum("opening"), closing = sum("closing");
  let level = opening;
  const bars = (["opening", "new", "expansion", "contraction", "churn", "closing"] as const).map((step): RevenueBar => {
    const units = sum(step), total = step === "opening" || step === "closing";
    const from = total ? 0 : level, to = total ? units : (level += units);
    return {
      step,
      from: fromUnits(from, decimals),
      to: fromUnits(to, decimals),
      value: fromUnits(units, decimals),
      accounts: lists[step].sort((a, b) => Math.abs(b.units) - Math.abs(a.units) || a.name.localeCompare(b.name)).map(({ units: _, ...m }) => m),
    };
  });
  return { bars, change: fromUnits(closing - opening, decimals), retention: opening ? (opening + sum("expansion") + sum("contraction") + sum("churn")) / opening : null };
}

export interface RevenuePart {
  /** The account, or null for the ones too small to draw alone. */
  account: RevenueMove | null;
  /** How many accounts the part stands for. */
  count: number;
  amount: number;
}

/** The parts an open bar splits into: the largest accounts, then the rest together. They add up to the bar. */
export function barParts(bar: RevenueBar, max: number, decimals = 2): RevenuePart[] {
  const own = bar.accounts.length <= max ? bar.accounts : bar.accounts.slice(0, Math.max(1, max - 1));
  const parts: RevenuePart[] = own.map((account) => ({ account, count: 1, amount: account.amount }));
  const rest = bar.accounts.slice(own.length);
  if (rest.length) parts.push({ account: null, count: rest.length, amount: fromUnits(rest.reduce((t, a) => t + toUnits(a.amount, decimals), 0), decimals) });
  return parts;
}
