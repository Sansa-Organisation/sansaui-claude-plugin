"use client";

/** Where the selection of a tab bar is and which part of it lies over each item. Plain numbers, no DOM. */

export interface Span {
  /** Left and right edge in pixels from the bar's own left edge. */
  a: number;
  b: number;
}

/** The item under a point: the one whose span holds it, or the nearest. -1 when there are none. */
export function itemAt(x: number, items: Span[]): number {
  let best = -1, gap = Infinity;
  items.forEach((s, i) => {
    const d = x < s.a ? s.a - x : x > s.b ? x - s.b : 0;
    if (d < gap) {
      gap = d;
      best = i;
    }
  });
  return best;
}

/** The selection under a finger: as wide as an item, centered on it, and never past the ends of the bar. */
export function spanUnder(x: number, width: number, bar: number): Span {
  const a = Math.min(Math.max(0, x - width / 2), Math.max(0, bar - width));
  return { a, b: a + width };
}

/** Keeps a window open while its two edges run apart or together: never thinner than `least`, never turned inside out. */
export function openSpan({ a, b }: Span, least: number): Span {
  if (b - a >= least) return { a, b };
  const mid = (a + b) / 2;
  return { a: mid - least / 2, b: mid + least / 2 };
}

/** The part of `item` a window covers, in the item's own pixels, or null when they do not meet. */
export function covered(item: Span, window: Span): Span | null {
  const a = Math.max(item.a, window.a) - item.a, b = Math.min(item.b, window.b) - item.a;
  return b - a > 0.01 ? { a, b } : null;
}

/** With room for `max`, the last place opens the rest when there are more: the shown ones and the ones behind it. */
export function splitItems<T>(items: T[], max: number): { shown: T[]; rest: T[] } {
  return items.length <= max ? { shown: items, rest: [] } : { shown: items.slice(0, Math.max(1, max - 1)), rest: items.slice(Math.max(1, max - 1)) };
}
