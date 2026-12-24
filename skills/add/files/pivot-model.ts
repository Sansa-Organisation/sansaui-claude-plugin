"use client";

import { decimalsOf, fromUnits, toUnits } from "./exact";

export interface PivotField {
  key: string;
  label: string;
  /** "text" groups rows and columns; "number" adds up. */
  type: "text" | "number";
  /** The order of a text field's groups, such as months or sizes. Default: alphabetical, numbers by value. */
  order?: string[];
  /** Shows a number as money in this currency. */
  currency?: string;
  /** Decimals kept and shown. Default: the most the data uses, up to 2. */
  decimals?: number;
}

export type PivotAggregate = "sum" | "count" | "average";
export interface PivotValue {
  field: string;
  aggregate: PivotAggregate;
}

/** What the table is made of. Fields in none of the three are left out. */
export interface PivotLayout {
  rows: string[];
  columns: string[];
  values: PivotValue[];
}

export type PivotRecord = Record<string, unknown>;

export interface PivotGroup {
  /** Unique within its axis: the labels from the top, joined. */
  id: string;
  label: string;
  /** 0 for the total, 1 for the outermost field. */
  depth: number;
  children: PivotGroup[];
  parent: PivotGroup | null;
  index: number;
}

export interface Pivot {
  /** The grand total, with the groups under it. */
  rows: PivotGroup;
  columns: PivotGroup;
  /** Null where no record has a number. */
  value: (row: PivotGroup, column: PivotGroup, value: number) => number | null;
  /** How many records are behind a cell. */
  count: (row: PivotGroup, column: PivotGroup) => number;
  /** The records behind a cell, in their own order. */
  records: (row: PivotGroup, column: PivotGroup) => PivotRecord[];
  /** Decimals each value is exact to. */
  decimals: number[];
}

const blank = "No value";
const natural = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/** Groups the records along one axis: a tree of groups, and for each record the group it falls in at every depth. */
function axis(records: PivotRecord[], fields: PivotField[]) {
  const root: PivotGroup = { id: "", label: "Total", depth: 0, children: [], parent: null, index: 0 };
  const groups = [root];
  const width = fields.length + 1;
  const path = new Int32Array(records.length * width);
  const children = new Map<number, Map<string, PivotGroup>>();
  records.forEach((r, i) => {
    let at = root;
    fields.forEach((f, d) => {
      const raw = r[f.key], label = raw == null || raw === "" ? blank : String(raw);
      let kids = children.get(at.index);
      if (!kids) children.set(at.index, (kids = new Map()));
      let next = kids.get(label);
      if (!next) {
        next = { id: at.id ? `${at.id}\u001f${label}` : label, label, depth: d + 1, children: [], parent: at, index: groups.length };
        kids.set(label, next);
        groups.push(next);
        at.children.push(next);
      }
      at = next;
      path[i * width + d + 1] = at.index;
    });
  });
  for (const g of groups) {
    const order = fields[g.depth]?.order;
    const place = (l: string) => (l === blank ? Infinity : order ? (order.indexOf(l) + order.length + 1) % (order.length + 1) : 0);
    g.children.sort((a, b) => place(a.label) - place(b.label) || natural.compare(a.label, b.label));
  }
  return { root, groups, path, width };
}

/**
 * Counts every record once into its cell, its subtotals and the grand totals, in one pass. Sums are kept in whole
 * units of the last decimal, so every column of subtotals adds up exactly; an average is its own sum over its own
 * count, never an average of averages.
 */
export function pivot(records: PivotRecord[], fields: PivotField[], layout: PivotLayout): Pivot {
  const field = (key: string) => fields.find((f) => f.key === key) ?? { key, label: key, type: "text" as const };
  const r = axis(records, layout.rows.map(field)), c = axis(records, layout.columns.map(field));
  const values = layout.values.map((v) => ({ ...v, spec: field(v.field) }));
  // An average of whole numbers is rarely whole: it gets two decimals unless the field says otherwise.
  const decimals = values.map((v) => (v.aggregate === "count" || v.spec.type !== "number" ? 0 : (v.spec.decimals ?? Math.max(v.aggregate === "average" ? 2 : 0, decimalsOf(records.map((x) => Number(x[v.field] ?? 0)))))));

  const stride = 1 + values.length * 2, slots = new Map<number, number>(), cols = c.groups.length;
  let data = new Float64Array(stride * 1024);
  for (let i = 0; i < records.length; i++) {
    const rec = records[i]!;
    for (let a = 0; a < r.width; a++) {
      const row = r.path[i * r.width + a]!;
      for (let b = 0; b < c.width; b++) {
        const key = row * cols + c.path[i * c.width + b]!;
        let at = slots.get(key);
        if (at === undefined) {
          slots.set(key, (at = slots.size * stride));
          if (at + stride > data.length) {
            const grown = new Float64Array(data.length * 2);
            grown.set(data);
            data = grown;
          }
        }
        data[at]!++;
        for (let v = 0; v < values.length; v++) {
          const raw = rec[values[v]!.field];
          if (raw == null || raw === "") continue;
          if (values[v]!.aggregate !== "count") {
            const n = Number(raw);
            if (!Number.isFinite(n)) continue;
            data[at + 1 + v * 2]! += toUnits(n, decimals[v]!);
          }
          data[at + 2 + v * 2]!++;
        }
      }
    }
  }
  const slot = (row: PivotGroup, col: PivotGroup) => slots.get(row.index * cols + col.index);
  return {
    rows: r.root,
    columns: c.root,
    decimals,
    count: (row, col) => {
      const at = slot(row, col);
      return at === undefined ? 0 : data[at]!;
    },
    value: (row, col, v) => {
      const at = slot(row, col);
      if (at === undefined || !values[v]) return null;
      const sum = data[at + 1 + v * 2]!, n = data[at + 2 + v * 2]!;
      if (values[v].aggregate === "count") return n;
      if (!n) return null;
      return values[v].aggregate === "sum" ? fromUnits(sum, decimals[v]!) : fromUnits(sum / n, decimals[v]!);
    },
    records: (row, col) => records.filter((_, i) => r.path[i * r.width + row.depth] === row.index && c.path[i * c.width + col.depth] === col.index),
  };
}

export interface PivotSort {
  /** The column group's id and the value's place, or "label" for the row names. */
  by: "label" | { column: string; value: number };
  direction: "asc" | "desc";
}

export const findGroup = (root: PivotGroup, id: string): PivotGroup | null => (root.id === id ? root : root.children.reduce<PivotGroup | null>((hit, g) => hit ?? (id === g.id || id.startsWith(`${g.id}\u001f`) ? findGroup(g, id) : null), null));

/** The groups in view from top to bottom: closed groups hide what is under them. Sorting keeps each group's own rows together. */
export function openRows(p: Pivot, closed: ReadonlySet<string>, sort: PivotSort | null): PivotGroup[] {
  const column = sort && sort.by !== "label" ? findGroup(p.columns, sort.by.column) : null;
  const order = (g: PivotGroup): PivotGroup[] => {
    if (!sort) return g.children;
    if (sort.by === "label") return sort.direction === "asc" ? g.children : [...g.children].reverse();
    if (!column) return g.children;
    const v = sort.by.value;
    // Groups with nothing in that column go last either way.
    return [...g.children].sort((a, b) => {
      const x = p.value(a, column, v), y = p.value(b, column, v);
      if (x === null || y === null) return (x === null ? 1 : 0) - (y === null ? 1 : 0);
      return sort.direction === "asc" ? x - y : y - x;
    });
  };
  const out: PivotGroup[] = [];
  const walk = (g: PivotGroup) => {
    for (const kid of order(g)) {
      out.push(kid);
      if (kid.children.length && !closed.has(kid.id)) walk(kid);
    }
  };
  walk(p.rows);
  return out;
}

/** The columns in view: the innermost open groups, with a subtotal after each open group that has several. */
export function openColumns(root: PivotGroup, closed: ReadonlySet<string>): { group: PivotGroup; total: boolean }[] {
  const out: { group: PivotGroup; total: boolean }[] = [];
  const walk = (g: PivotGroup) => {
    for (const kid of g.children) {
      if (!kid.children.length || closed.has(kid.id)) out.push({ group: kid, total: false });
      else {
        walk(kid);
        out.push({ group: kid, total: true });
      }
    }
  };
  walk(root);
  return out;
}

export type PivotZone = "fields" | "rows" | "columns" | "values";
/** A chip in the builder: a field in one zone, or one value (a field can be summed and averaged side by side). */
export interface PivotChip {
  zone: PivotZone;
  field: string;
  aggregate?: PivotAggregate;
}

/** The fields left over, in their own order. A number stays on offer as long as one way to add it up is unused. */
export const unusedFields = (fields: PivotField[], l: PivotLayout) =>
  fields.filter((f) => !l.rows.includes(f.key) && !l.columns.includes(f.key) && !l.values.some((v) => v.field === f.key));

/** Moves a chip to a place in a zone and returns the new layout. A field groups rows or columns, never both. */
export function movePivotChip(l: PivotLayout, fields: PivotField[], chip: PivotChip, to: PivotZone, index = Infinity): PivotLayout {
  const same = (v: PivotValue) => v.field === chip.field && (chip.zone !== "values" || v.aggregate === chip.aggregate);
  const next: PivotLayout = {
    rows: chip.zone === "rows" || to === "rows" || to === "columns" ? l.rows.filter((k) => k !== chip.field) : [...l.rows],
    columns: chip.zone === "columns" || to === "rows" || to === "columns" ? l.columns.filter((k) => k !== chip.field) : [...l.columns],
    values: chip.zone === "values" ? l.values.filter((v) => !same(v)) : [...l.values],
  };
  if (to === "fields") return next;
  if (to === "values") {
    const number = fields.find((f) => f.key === chip.field)?.type === "number";
    const wanted = chip.aggregate ?? (number ? "sum" : "count");
    // The same number twice the same way says nothing new: take the next way it isn't shown yet.
    const free = [wanted, ...(number ? (["sum", "average", "count"] as const) : (["count"] as const))].find((a) => !next.values.some((v) => v.field === chip.field && v.aggregate === a));
    if (free) next.values.splice(Math.min(index, next.values.length), 0, { field: chip.field, aggregate: free });
    return next;
  }
  next[to].splice(Math.min(index, next[to].length), 0, chip.field);
  return next;
}

/** Five steps of shading for a number between the smallest and largest of its kind; 0 for none. */
export const heatStep = (v: number | null, lo: number, hi: number) => (v === null ? 0 : hi <= lo ? 3 : Math.min(5, 1 + Math.floor(((v - lo) / (hi - lo)) * 5)));
