"use client";

import { type CSSProperties, type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { cx } from "./lib";
import { Checkbox } from "./checkbox";
import { ArrowDownIcon, ArrowUpIcon } from "./icon-set";
import { useScrollEdges } from "./scroll-edges";

export interface TableColumn<T> {
  key: string;
  header: ReactNode;
  /** What the cell shows. Without it, row[key]. */
  cell?: (row: T) => ReactNode;
  /** What sorting compares. Without it, row[key]. */
  sortValue?: (row: T) => string | number | Date | null | undefined;
  /** "end" for numbers, so digits line up. */
  align?: "start" | "end";
  sortable?: boolean;
  width?: number | string;
}

export interface TableSort {
  key: string;
  direction: "asc" | "desc";
}

export interface TableProps<T> {
  columns: TableColumn<T>[];
  rows: T[];
  /**
   * What tells the rows apart: the name of a field, such as "id", or a function. A server component can't pass
   * functions, so use the name there, and put what a cell shows in the row itself instead of in the column's cell.
   */
  rowKey: Extract<keyof T, string> | ((row: T) => string);
  /** Names the table for screen readers. It doesn't show; for a visible title, put a heading above the table. */
  caption: ReactNode;
  sort?: TableSort | null;
  defaultSort?: TableSort | null;
  onSortChange?: (sort: TableSort | null) => void;
  /** Adds a checkbox to each row and a select-all checkbox to the header. */
  selectable?: boolean;
  selected?: string[];
  defaultSelected?: string[];
  onSelectedChange?: (keys: string[]) => void;
  density?: "compact" | "default" | "relaxed";
  /** "lg" is sized for reading, on a page with 16 to 18px text. Default "md", sized for apps. */
  size?: "md" | "lg";
  emptyText?: ReactNode;
  className?: string;
  /** Height before the body scrolls under a sticky header. */
  maxHeight?: number | string;
}

const compare = (a: unknown, b: unknown) => {
  if (a == null) return b == null ? 0 : 1;
  if (b == null) return -1;
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
};

function useControlled<V>(value: V | undefined, initial: V, onChange?: (v: V) => void) {
  const [own, setOwn] = useState(initial);
  const current = value === undefined ? own : value;
  return [current, (next: V) => (value === undefined ? setOwn(next) : undefined, onChange?.(next))] as const;
}

/** Records in rows. Sort by a column, select rows to act on them; the look comes from the influence. */
export function Table<T>({
  columns,
  rows,
  rowKey,
  caption,
  sort: sortProp,
  defaultSort = null,
  onSortChange,
  selectable,
  selected: selectedProp,
  defaultSelected = [],
  onSelectedChange,
  density = "default",
  size = "md",
  emptyText = "Nothing here yet",
  className,
  maxHeight,
}: TableProps<T>) {
  const [sort, setSort] = useControlled<TableSort | null>(sortProp, defaultSort, onSortChange);
  const [selected, setSelected] = useControlled<string[]>(selectedProp, defaultSelected, onSelectedChange);
  const { ref: root, captionId, regionProps } = useScrollRegion();
  const more = useScrollEdges(root);
  const keyOf = typeof rowKey === "function" ? rowKey : (row: T) => String(row[rowKey]);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return rows;
    const get = col.sortValue ?? ((r: T) => (r as Record<string, unknown>)[col.key]);
    const out = [...rows].sort((a, b) => compare(get(a), get(b)));
    return sort.direction === "desc" ? out.reverse() : out;
  }, [rows, columns, sort]);

  const keys = sorted.map(keyOf);
  const chosen = new Set(selected);
  const all = keys.length > 0 && keys.every((k) => chosen.has(k));
  const some = !all && keys.some((k) => chosen.has(k));

  // Ascending, then descending, then back to the original order.
  const cycle = (key: string) => setSort(sort?.key !== key ? { key, direction: "asc" } : sort.direction === "asc" ? { key, direction: "desc" } : null);
  const toggle = (key: string, on: boolean) => setSelected(on ? [...selected, key] : selected.filter((k) => k !== key));

  return (
    <div
      ref={root}
      className={cx("sui-table", className)}
      data-density={density}
      data-size={size}
      data-limited={more.left || more.right ? "" : undefined}
      style={{ maxHeight, "--_more-left": more.left ? 1 : 0, "--_more-right": more.right ? 1 : 0 } as CSSProperties}
      {...regionProps}
    >
      <table className="sui-table-table">
        <caption id={captionId} className="sui-table-caption">{caption}</caption>
        <thead className="sui-table-head">
          <tr>
            {selectable && (
              <th className="sui-table-head-cell" style={{ width: 1, lineHeight: 0 }}>
                <Checkbox
                  aria-label="Select all rows"
                  checked={all}
                  indeterminate={some}
                  onCheckedChange={(on) => setSelected(on ? Array.from(new Set([...selected, ...keys])) : selected.filter((k) => !keys.includes(k)))}
                />
              </th>
            )}
            {columns.map((c) => {
              const active = sort?.key === c.key ? sort.direction : undefined;
              return (
                <th
                  key={c.key}
                  scope="col"
                  className="sui-table-head-cell"
                  data-sorted={active}
                  aria-sort={active === "asc" ? "ascending" : active === "desc" ? "descending" : c.sortable ? "none" : undefined}
                  style={{ width: c.width, textAlign: c.align === "end" ? "end" : undefined }}
                >
                  {c.sortable ? (
                    <button type="button" className="sui-table-sort" onClick={() => cycle(c.key)} style={c.align === "end" ? { flexDirection: "row-reverse" } : undefined}>
                      {c.header}
                      {active === "desc" ? <ArrowDownIcon size={12} /> : <ArrowUpIcon size={12} />}
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 ? (
            <tr>
              <td className="sui-table-empty" colSpan={columns.length + (selectable ? 1 : 0)}>
                {emptyText}
              </td>
            </tr>
          ) : (
            sorted.map((row, i) => {
              const key = keys[i]!;
              const on = chosen.has(key);
              return (
                <tr key={key} className="sui-table-row" data-selected={on ? "" : undefined} aria-selected={selectable ? on : undefined}>
                  {selectable && (
                    <td className="sui-table-cell" style={{ lineHeight: 0 }}>
                      <Checkbox aria-label="Select row" checked={on} onCheckedChange={(v) => toggle(key, v)} />
                    </td>
                  )}
                  {columns.map((c) => (
                    <td key={c.key} className="sui-table-cell" style={c.align === "end" ? { textAlign: "end" } : undefined}>
                      {c.cell ? c.cell(row) : ((row as Record<string, unknown>)[c.key] as ReactNode)}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

/**
 * A scroll area that overflows has to be reachable by keyboard (WCAG 2.1.1). While it overflows, the table's wrapper
 * becomes a focusable region named by its caption; when everything fits it stays out of the Tab order.
 */
export function useScrollRegion() {
  const ref = useRef<HTMLDivElement>(null);
  const captionId = useId();
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const measure = () => setOverflows(el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    measure();
    return () => observer.disconnect();
  }, []);
  const regionProps = overflows ? { tabIndex: 0, role: "region", "aria-labelledby": captionId } : {};
  return { ref, captionId, regionProps };
}
