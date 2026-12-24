"use client";

/**
 * The data grid's arithmetic, kept apart from React so it can be tested on its own: sorting, the sort cycle and
 * which rows a virtualized grid renders.
 */

export interface GridSort {
  key: string;
  direction: "asc" | "desc";
}

/** Nulls last; dates and numbers by value; text by the locale, with numbers inside it compared as numbers. */
export function compareValues(a: unknown, b: unknown) {
  if (a == null) return b == null ? 0 : 1;
  if (b == null) return -1;
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
}

/** A stable sort: equal rows keep their order, in both directions. */
export function sortRows<T>(rows: T[], get: (row: T) => unknown, direction: "asc" | "desc") {
  const sign = direction === "asc" ? 1 : -1;
  return rows
    .map((row, i) => ({ row, i, v: get(row) }))
    .sort((a, b) => {
      // Empty values stay last whichever way the column is sorted.
      if (a.v == null || b.v == null) return compareValues(a.v, b.v) || a.i - b.i;
      return sign * compareValues(a.v, b.v) || a.i - b.i;
    })
    .map((x) => x.row);
}

/**
 * The next sort when a header is pressed. "three-state": ascending, descending, then back to the original order
 * (Ant Design, Carbon, MUI, TanStack). "toggle": ascending, then descending and back (Fluent's useTableSort,
 * Primer's DataTable, AppKit's table view).
 */
export function nextSort(current: GridSort | null, key: string, cycle: "three-state" | "toggle"): GridSort | null {
  if (current?.key !== key) return { key, direction: "asc" };
  if (current.direction === "asc") return { key, direction: "desc" };
  return cycle === "toggle" ? { key, direction: "asc" } : null;
}

/**
 * The rows to render: the ones in view with some overscan, plus any that must stay (the row holding the tab stop, the
 * row being edited), as runs with the gaps between them. A gap is drawn as one spacer of gap x rowHeight.
 */
export function virtualRows(opts: { count: number; rowHeight: number; scrollTop: number; viewport: number; overscan?: number; keep?: number[] }) {
  const { count, rowHeight, scrollTop, viewport, overscan = 8, keep = [] } = opts;
  if (count === 0) return [] as ({ gap: number } | { index: number })[];
  const h = Math.max(1, rowHeight);
  const first = Math.max(0, Math.floor(scrollTop / h) - overscan);
  const last = Math.min(count - 1, Math.ceil((scrollTop + viewport) / h) + overscan);
  const indices = new Set<number>();
  for (let i = first; i <= last; i++) indices.add(i);
  for (const k of keep) if (k >= 0 && k < count) indices.add(k);
  const sorted = [...indices].sort((a, b) => a - b);
  const out: ({ gap: number } | { index: number })[] = [];
  let next = 0;
  for (const i of sorted) {
    if (i > next) out.push({ gap: i - next });
    out.push({ index: i });
    next = i + 1;
  }
  if (next < count) out.push({ gap: count - next });
  return out;
}
