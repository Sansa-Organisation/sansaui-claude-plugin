"use client";

/** Numbers in one locale. Plain functions, no React, so the tests can import them. */

/** The language of the built-in labels, and of numbers and dates until SansaUI is given another `locale`. */
export const defaultLocale = "en-US";

interface NumberFormats {
  /** In full under 10,000, compact above. */
  auto: (v: number) => string;
  full: (v: number) => string;
  compact: (v: number) => string;
  /** At most one decimal, for shares and percentages: 9.9, or 9,9 in Swedish. */
  decimal: (v: number) => string;
}

const byLocale = new Map<string, NumberFormats>();
const byFormat = new WeakMap<(v: number) => string, NumberFormats>();

/** The formatters of one locale; the same functions every time, so they are safe as hook dependencies. */
export function numberFormats(locale: string = defaultLocale): NumberFormats {
  const known = byLocale.get(locale);
  if (known) return known;
  const compact = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
  const full = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const one = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const out: NumberFormats = {
    auto: (v) => (Math.abs(v) < 10_000 ? full.format(v) : compact.format(v)),
    full: (v) => full.format(v),
    compact: (v) => compact.format(v),
    decimal: (v) => one.format(v),
  };
  byLocale.set(locale, out);
  byFormat.set(out.auto, out);
  return out;
}

/** In full under 10,000, compact above, in English. Components use the locale given to SansaUI instead. */
export const formatNumber = numberFormats().auto;

/** One style per axis: when the largest tick reaches 10,000 every tick is compact, otherwise every tick is in full. */
export const axisFormatter = (format: (v: number) => string, ticks: number[]) => {
  const auto = byFormat.get(format);
  if (!auto) return format;
  return Math.max(...ticks.map(Math.abs)) >= 10_000 ? auto.compact : auto.full;
};

/**
 * Which labels to print along an axis: evenly spaced, at the smallest step where none touch. Labels center on their
 * point and only lean inwards where they would leave the drawing.
 */
export function axisLabels(widths: number[], at: (i: number) => number, max: number, gap = 14): Map<number, "start" | "middle" | "end"> {
  const n = widths.length;
  for (let every = 1; ; every++) {
    const out = new Map<number, "start" | "middle" | "end">();
    let right = -Infinity;
    let fits = true;
    for (let i = 0; i < n && fits; i += every) {
      const w = widths[i]!, x = at(i);
      const anchor = x - w / 2 < 0 ? "start" : x + w / 2 > max ? "end" : "middle";
      const left = anchor === "start" ? x : anchor === "end" ? x - w : x - w / 2;
      if (left < right + gap) fits = false;
      out.set(i, anchor);
      right = left + w;
    }
    if (fits || every >= n) return out;
  }
}
