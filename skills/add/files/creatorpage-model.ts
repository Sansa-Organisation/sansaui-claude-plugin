"use client";

import { parseDay, writeDay } from "./schedule-dates";

export interface CreatorNumber {
  /** What is counted: "Views for a film". */
  name: string;
  value: number;
  /** "percent" writes 0.062 as "6.2%". */
  unit?: "count" | "percent";
  /** The platform it was counted on. */
  where: string;
  /** What it was counted over: "Middle of the last 12 films". */
  over?: string;
  /** The first and last day it covers, as "2026-10-01". Leave both out for a number of one day, such as followers. */
  from?: string;
  to?: string;
  /** The day it was read. */
  on: string;
  /** How it got here: typed in by hand, from a file the platform gave out, or read from the account. */
  source: "typed" | "file" | "account";
  /** Earlier values, oldest first, drawn as columns of dots. The last one is the newest. */
  history?: number[];
}

const day = (iso: string) => {
  const d = parseDay(iso);
  if (d === null) throw new Error(`"${iso}" is not a day. Write it as "2027-01-15".`);
  return d;
};
const sources = { typed: "Typed in by hand", file: "From the platform's own file", account: "Read from the account" };

/** A number with everything that makes it mean something. It is cut, never rounded up: 1,950,000 is "1.9M". Older than 90 days is marked, and nothing here is ever called verified. */
export function readNumber(n: CreatorNumber, today: number, locale = "en-US") {
  const year = (d: number) => new Date(d * 864e5).getUTCFullYear(), on = day(n.on);
  const say = (d: number, full = year(d) !== year(today)) => writeDay(d, locale, { month: "short", day: "numeric", ...(full && { year: "numeric" }) });
  const value = new Intl.NumberFormat(locale, { ...(n.unit === "percent" ? { style: "percent" } : { notation: "compact" }), maximumFractionDigits: 1, roundingMode: "trunc" }).format(n.value);
  const from = n.from === undefined ? null : day(n.from), to = n.to === undefined ? null : day(n.to);
  const period = from !== null && to !== null ? `${say(from, year(from) !== year(to))} to ${say(to)}` : from !== null ? `Since ${say(from)}` : to !== null ? `Up to ${say(to)}` : "";
  const age = Math.max(0, today - on);
  return { value, period, source: `${sources[n.source]} on ${say(on)}`, old: age > 90 ? `${Math.floor(age / 30)} months old` : null };
}

/** How many dots each column gets, from 1 to `most`. The columns start at zero, so twice the value is twice the height. */
export function dotColumns(history: number[], most: number): number[] {
  const top = Math.max(...history, 0);
  return history.map((v) => (top <= 0 || v <= 0 ? 0 : Math.max(1, Math.round((v / top) * most))));
}
