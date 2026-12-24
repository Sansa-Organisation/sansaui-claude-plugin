"use client";

import { type CSSProperties, type KeyboardEvent, type ReactNode, useMemo, useRef, useState } from "react";
import { cx } from "./lib";
import { type TableColumn, useScrollRegion } from "./table";
import { Chevron, flatten, useControlled } from "./tree";

export interface TreeTableProps<T extends { children?: T[] }> {
  /** The table's columns; sorting is not offered, as children stay under their parent. */
  columns: Omit<TableColumn<T>, "sortable" | "sortValue">[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Names the table for screen readers. */
  caption: ReactNode;
  expanded?: string[];
  defaultExpanded?: string[];
  onExpandedChange?: (keys: string[]) => void;
  density?: "compact" | "default" | "relaxed";
  /** Enter on a row. */
  onRowAction?: (row: T) => void;
  className?: string;
  maxHeight?: number | string;
}

/** Where focus is: a row (col -1) or one of its cells. */
interface Spot {
  key: string;
  col: number;
}

/**
 * The table with rows that open to show their children, following the WAI-ARIA treegrid pattern. It renders with the
 * table's own classes, so it looks like the table in every influence.
 */
export function TreeTable<T extends { children?: T[] }>({
  columns,
  rows,
  rowKey,
  caption,
  expanded: expandedProp,
  defaultExpanded = [],
  onExpandedChange,
  density = "default",
  onRowAction,
  className,
  maxHeight,
}: TreeTableProps<T>) {
  const [expanded, setExpanded] = useControlled(expandedProp, defaultExpanded, onExpandedChange);
  const open = useMemo(() => new Set(expanded), [expanded]);
  // flatten works on ids; wrap each row with its key.
  type Node = { id: string; row: T; children?: Node[] };
  const wrap = (list: T[]): Node[] => list.map((row) => ({ id: rowKey(row), row, children: row.children?.length ? wrap(row.children) : undefined }));
  const tree = useMemo(() => wrap(rows), [rows, rowKey]);
  const visible = useMemo(() => flatten(tree, open), [tree, open]);
  const [spot, setSpot] = useState<Spot | null>(null);
  const body = useRef<HTMLTableSectionElement>(null);

  const current = spot && visible.some((r) => r.node.id === spot.key) ? spot : { key: visible[0]?.node.id ?? "", col: -1 };
  const setOpen = (key: string, on: boolean) => {
    if (open.has(key) !== on) setExpanded(on ? Array.from(new Set([...expanded, key])) : expanded.filter((k) => k !== key));
  };
  const move = (next: Spot) => {
    setSpot(next);
    // Focus now, so a quick run of keys lands on the right row; a row that has just appeared gets it after render.
    const find = () => {
      const tr = body.current?.querySelector<HTMLElement>(`tr[data-key="${CSS.escape(next.key)}"]`);
      return next.col < 0 ? tr : tr?.querySelectorAll<HTMLElement>("td")[next.col];
    };
    const el = find();
    if (el) el.focus();
    else requestAnimationFrame(() => find()?.focus());
  };

  const onKeyDown = (e: KeyboardEvent<HTMLElement>, index: number) => {
    const r = visible[index]!;
    const key = r.node.id;
    const kids = !!r.node.children;
    // Read the column from where the key was pressed, not from state, which may not have caught up yet.
    const target = e.target as HTMLElement;
    const col = target.tagName === "TD" ? (target as HTMLTableCellElement).cellIndex : -1;
    const last = columns.length - 1;
    const to = (i: number, c = col) => visible[i] && (e.preventDefault(), move({ key: visible[i]!.node.id, col: c }));
    switch (e.key) {
      case "ArrowDown":
        return to(index + 1);
      case "ArrowUp":
        return to(index - 1);
      case "ArrowRight":
        e.preventDefault();
        if (col < 0 && kids && !open.has(key)) return setOpen(key, true);
        return col < last ? move({ key, col: col + 1 }) : undefined;
      case "ArrowLeft":
        e.preventDefault();
        if (col > 0) return move({ key, col: col - 1 });
        if (col === 0) return move({ key, col: -1 });
        if (kids && open.has(key)) return setOpen(key, false);
        return r.parent ? move({ key: r.parent, col: -1 }) : undefined;
      case "Home":
        if (col >= 0 && !e.ctrlKey) return e.preventDefault(), move({ key, col: 0 });
        return to(0);
      case "End":
        if (col >= 0 && !e.ctrlKey) return e.preventDefault(), move({ key, col: last });
        return to(visible.length - 1);
      case "Enter":
        if (col >= 0) return;
        e.preventDefault();
        if (kids) setOpen(key, !open.has(key));
        return onRowAction?.(r.node.row);
    }
  };

  const { ref: scrollRoot, captionId, regionProps } = useScrollRegion();
  return (
    <div ref={scrollRoot} className={cx("sui-table", "sui-treetable", className)} data-density={density} style={maxHeight != null ? { maxHeight } : undefined} {...regionProps}>
      <table className="sui-table-table" role="treegrid" aria-readonly="true">
        <caption id={captionId} className="sui-table-caption">{caption}</caption>
        <thead className="sui-table-head">
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className="sui-table-head-cell" style={{ width: c.width, textAlign: c.align === "end" ? "end" : undefined }}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody ref={body}>
          {visible.map((r, i) => {
            const { id: key, row, children } = r.node;
            const isOpen = !!children && open.has(key);
            const here = current.key === key;
            return (
              <tr
                key={key}
                data-key={key}
                className="sui-table-row sui-treetable-row"
                aria-level={r.level}
                aria-setsize={r.setSize}
                aria-posinset={r.posInSet}
                aria-expanded={children ? isOpen : undefined}
                data-expanded={isOpen ? "" : undefined}
                tabIndex={here && current.col < 0 ? 0 : -1}
                onKeyDown={(e) => onKeyDown(e, i)}
                onFocus={(e) => e.target === e.currentTarget && setSpot({ key, col: -1 })}
              >
                {columns.map((c, ci) => {
                  const content = c.cell ? c.cell(row) : ((row as Record<string, unknown>)[c.key] as ReactNode);
                  return (
                    <td
                      key={c.key}
                      className="sui-table-cell sui-treetable-cell"
                      role="gridcell"
                      tabIndex={here && current.col === ci ? 0 : -1}
                      onFocus={() => setSpot({ key, col: ci })}
                      style={c.align === "end" ? { textAlign: "end" } : undefined}
                    >
                      {ci === 0 ? (
                        <span className="sui-treetable-lead" style={{ "--_lvl": r.level } as CSSProperties}>
                          {children ? (
                            <span
                              className="sui-treetable-toggle"
                              data-expanded={isOpen ? "" : undefined}
                              aria-hidden="true"
                              onClick={(e) => (e.stopPropagation(), setOpen(key, !isOpen), move({ key, col: -1 }))}
                            >
                              <Chevron />
                            </span>
                          ) : (
                            <span className="sui-treetable-toggle" style={{ visibility: "hidden" }} aria-hidden="true" />
                          )}
                          <span>{content}</span>
                        </span>
                      ) : (
                        content
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
