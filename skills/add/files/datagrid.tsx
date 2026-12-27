"use client";

import { behaviorDefaults } from "./behavior";
import { type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type UIEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cx } from "./lib";
import { type GridSort, nextSort, sortRows, virtualRows } from "./datagrid-model";
import { useSansa } from "./provider";
import { CheckMark, useControlled } from "./tree";
import { ArrowDownIcon, ArrowUpIcon } from "./icon-set";

export type { GridSort as DataGridSort } from "./datagrid-model";

export interface DataGridColumn<T> {
  key: string;
  header: string;
  /** What the cell shows. Without it, row[key]. */
  cell?: (row: T) => ReactNode;
  /** The text the editor starts with. Without it, String(row[key]). */
  editValue?: (row: T) => string;
  /** Turns edited text into the value passed to onCellEdit. Without it, the text. */
  parse?: (text: string) => unknown;
  align?: "start" | "end";
  /** Starting width in pixels (default 160). */
  width?: number;
  minWidth?: number;
  editable?: boolean;
  /** The header sorts the rows: press it, or Enter on it. */
  sortable?: boolean;
  /** What sorting compares. Without it, row[key]. */
  sortValue?: (row: T) => string | number | Date | null | undefined;
}

export interface DataGridProps<T> {
  columns: DataGridColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Names the grid for screen readers. */
  caption: string;
  selectable?: boolean;
  selected?: string[];
  defaultSelected?: string[];
  onSelectedChange?: (keys: string[]) => void;
  onCellEdit?: (rowKey: string, columnKey: string, value: unknown) => void;
  /** Keeps the first column (and the checkbox column) in view while scrolling sideways. Default true. */
  pinFirstColumn?: boolean;
  density?: "compact" | "default" | "relaxed";
  className?: string;
  maxHeight?: number | string;
  /** The sorted column and direction (controlled), or defaultSort. */
  sort?: GridSort | null;
  defaultSort?: GridSort | null;
  onSortChange?: (sort: GridSort | null) => void;
  /**
   * Renders only the rows in view (and the one holding focus), so long lists stay fast. Default: on when maxHeight is
   * set and there are more than 100 rows. Rows must all be the same height.
   */
  virtualize?: boolean;
}

interface Pos {
  r: number;
  c: number;
}

const visuallyHidden: CSSProperties = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" };

/**
 * The table as a grid you work in: arrow keys move from cell to cell, columns resize, the first column stays in view,
 * rows are selected with checkboxes and editable cells change in place. It renders with the table's own classes.
 */
export function DataGrid<T>({
  columns,
  rows: source,
  rowKey,
  caption,
  selectable,
  selected: selectedProp,
  defaultSelected = [],
  onSelectedChange,
  onCellEdit,
  pinFirstColumn = true,
  density = "default",
  className,
  maxHeight,
  sort: sortProp,
  defaultSort = null,
  onSortChange,
  virtualize,
}: DataGridProps<T>) {
  const { behavior } = useSansa();
  const [selected, setSelected] = useControlled(selectedProp, defaultSelected, onSelectedChange);
  const [sort, setSort] = useControlled<GridSort | null>(sortProp, defaultSort, onSortChange);
  const rows = useMemo(() => {
    const col = sort && columns.find((c) => c.key === sort.key);
    if (!sort || !col) return source;
    return sortRows(source, col.sortValue ?? ((r: T) => (r as Record<string, unknown>)[col.key]), sort.direction);
  }, [source, columns, sort]);
  // Only what someone dragged is kept: a column that comes later, or gets another width, has the one it asks for.
  const [dragged, setDragged] = useState<Record<string, number>>({});
  const widths = Object.fromEntries(columns.map((c) => [c.key, dragged[c.key] ?? c.width ?? 160]));
  const [active, setActive] = useState<Pos>({ r: 0, c: 0 });
  const [editing, setEditing] = useState<{ r: number; c: number; text: string } | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const table = useRef<HTMLTableElement>(null);

  const offset = selectable ? 1 : 0;
  const colCount = columns.length + offset;
  const keys = rows.map(rowKey);
  const chosen = new Set(selected);
  const all = keys.length > 0 && keys.every((k) => chosen.has(k));
  const some = !all && keys.some((k) => chosen.has(k));
  const lastRow = rows.length - 1;
  // Keep the tab stop inside the grid when rows go away.
  const tab = { r: Math.min(active.r, lastRow), c: Math.min(active.c, colCount - 1) };

  /* ---------------------------------------------------------- sorting ----------------------------------------------- */
  const cycle = behavior.sortCycle ?? behaviorDefaults.sortCycle;
  const sortBy = (key: string) => {
    const col = columns.find((c) => c.key === key);
    if (!col?.sortable) return;
    const next = nextSort(sort, key, cycle);
    setSort(next);
    setAnnounce(next ? `Sorted by ${col.header}, ${next.direction === "asc" ? "ascending" : "descending"}.` : "Original order.");
  };

  /* ---------------------------------------------------------- virtual rows ------------------------------------------ */
  // Only the rows in view are rendered, with spacers for the rest; the row with the tab stop and the one being edited
  // always render, so focus and the screen reader's place survive scrolling. aria-rowindex keeps every row's place.
  const virtual = virtualize ?? (maxHeight != null && rows.length > 100);
  const [scroll, setScroll] = useState({ top: 0, height: 600 });
  const [rowHeight, setRowHeight] = useState(40);
  const [bodyTop, setBodyTop] = useState(40);
  const onScroll = virtual ? (e: UIEvent<HTMLDivElement>) => setScroll({ top: e.currentTarget.scrollTop, height: e.currentTarget.clientHeight }) : undefined;
  useLayoutEffect(() => {
    if (!virtual) return;
    const t = table.current;
    const box = t?.parentElement;
    const row = t?.querySelector<HTMLElement>("tbody > tr.sui-datagrid-row");
    if (!t || !box) return;
    if (row && Math.abs(row.getBoundingClientRect().height - rowHeight) > 0.5) setRowHeight(row.getBoundingClientRect().height);
    const top = (t.tBodies[0]?.offsetTop ?? 0) + t.offsetTop;
    if (Math.abs(top - bodyTop) > 0.5) setBodyTop(top);
    if (box.clientHeight !== scroll.height) setScroll({ top: box.scrollTop, height: box.clientHeight });
  });
  const headHeight = table.current?.tHead?.offsetHeight ?? bodyTop;
  const runs = virtual
    ? virtualRows({
        count: rows.length,
        rowHeight,
        scrollTop: scroll.top + headHeight - bodyTop,
        viewport: scroll.height - headHeight,
        keep: [tab.r, editing?.r ?? -1],
      })
    : rows.map((_, index) => ({ index }));
  const page = virtual ? Math.max(5, Math.floor((scroll.height - headHeight) / rowHeight) - 1) : 5;
  // A cell asked for before its row rendered gets focus once it has.
  const pendingFocus = useRef<Pos | null>(null);
  useLayoutEffect(() => {
    const p = pendingFocus.current;
    if (!p) return;
    const el = cellAt(p);
    if (el) {
      pendingFocus.current = null;
      el.focus();
      reveal(el);
    }
  });

  const cellAt = (p: Pos) => table.current?.querySelector<HTMLElement>(`[data-cell="${p.r}:${p.c}"]`);
  const focusCell = (p: Pos) => {
    const next = { r: Math.max(-1, Math.min(lastRow, p.r)), c: Math.max(0, Math.min(colCount - 1, p.c)) };
    setActive(next);
    const el = cellAt(next);
    if (el) (el.focus(), reveal(el));
    else pendingFocus.current = next;
  };
  // The browser scrolls a focused cell into the box, not out from under the pinned column or the sticky header.
  const reveal = (el: HTMLElement) => {
    const box = table.current?.parentElement;
    if (!box || el.classList.contains("sui-datagrid-pinned")) return;
    const r = el.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    const rtl = getComputedStyle(box).direction === "rtl";
    const pins = [...(el.parentElement?.querySelectorAll<HTMLElement>(".sui-datagrid-pinned") ?? [])].map((p) => p.getBoundingClientRect());
    if (pins.length) {
      const edge = rtl ? Math.min(...pins.map((p) => p.left)) : Math.max(...pins.map((p) => p.right));
      if (!rtl && r.left < edge) box.scrollLeft -= edge - r.left;
      if (rtl && r.right > edge) box.scrollLeft += r.right - edge;
    }
    const head = table.current?.tHead?.getBoundingClientRect();
    if (head && el.closest("tbody") && r.top < head.bottom) box.scrollTop -= head.bottom - r.top;
    if (r.bottom > b.bottom) box.scrollTop += r.bottom - b.bottom;
  };

  const toggleRow = (r: number) => {
    const key = keys[r]!;
    const on = !chosen.has(key);
    setSelected(on ? [...selected, key] : selected.filter((k) => k !== key));
    setAnnounce(`Row ${r + 1} ${on ? "selected" : "not selected"}.`);
  };
  const toggleAll = () => {
    setSelected(all ? selected.filter((k) => !keys.includes(k)) : Array.from(new Set([...selected, ...keys])));
    setAnnounce(all ? "No rows selected." : `All ${keys.length} rows selected.`);
  };

  const column = (c: number) => (c >= offset ? columns[c - offset] : undefined);
  const startEdit = (p: Pos, text?: string) => {
    const col = column(p.c);
    const row = rows[p.r];
    if (!col?.editable || !row) return false;
    const initial = col.editValue ? col.editValue(row) : String((row as Record<string, unknown>)[col.key] ?? "");
    setEditing({ ...p, text: text ?? initial });
    return true;
  };
  const commit = (move?: Pos) => {
    if (!editing) return;
    const col = column(editing.c)!;
    const row = rows[editing.r]!;
    onCellEdit?.(rowKey(row), col.key, col.parse ? col.parse(editing.text) : editing.text);
    setAnnounce(`${col.header} saved.`);
    setEditing(null);
    requestAnimationFrame(() => focusCell(move ?? editing));
  };
  const cancel = () => {
    if (!editing) return;
    const at = editing;
    setEditing(null);
    setAnnounce("Edit cancelled.");
    requestAnimationFrame(() => focusCell(at));
  };

  /* ---------------------------------------------------------- resizing ---------------------------------------------- */
  const resize = (key: string, width: number) => {
    const col = columns.find((c) => c.key === key)!;
    const w = Math.round(Math.max(col.minWidth ?? 64, Math.min(800, width)));
    setDragged((all) => ({ ...all, [key]: w }));
    return w;
  };
  const drag = useRef<{ key: string; x0: number; w0: number; rtl: boolean } | null>(null);
  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      const d = drag.current;
      if (d) resize(d.key, d.w0 + (e.clientX - d.x0) * (d.rtl ? -1 : 1));
    };
    const onUp = () => ((drag.current = null), setDragging(null));
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [dragging]);
  const onResizerDown = (e: ReactPointerEvent<HTMLElement>, key: string) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    drag.current = { key, x0: e.clientX, w0: widths[key]!, rtl: getComputedStyle(e.currentTarget).direction === "rtl" };
    setDragging(key);
  };

  /* ---------------------------------------------------------- keyboard ---------------------------------------------- */
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    if (target.tagName === "INPUT") return;
    // In a resize handle: Left and Right resize, Enter or Escape go back to the header.
    if (target.dataset.resize) {
      const key = target.dataset.resize;
      const step = e.shiftKey ? 32 : 8;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const w = resize(key, widths[key]! + (e.key === "ArrowRight" ? step : -step));
        setAnnounce(`${w} pixels.`);
      } else if (e.key === "Enter" || e.key === "Escape") {
        e.preventDefault();
        target.closest<HTMLElement>("[data-cell]")?.focus();
      }
      return;
    }
    const at = target.dataset.cell?.split(":").map(Number);
    if (!at) return;
    const p = { r: at[0]!, c: at[1]! };
    const ctrl = e.ctrlKey || e.metaKey;
    const go = (next: Pos) => (e.preventDefault(), focusCell(next));
    switch (e.key) {
      case "ArrowRight":
        return go({ ...p, c: p.c + 1 });
      case "ArrowLeft":
        return go({ ...p, c: p.c - 1 });
      case "ArrowDown":
        return go({ ...p, r: p.r + 1 });
      case "ArrowUp":
        return go({ ...p, r: p.r - 1 });
      case "Home":
        // Ctrl Home goes back to the top as well, so the first rows show under the header.
        if (ctrl && table.current?.parentElement) table.current.parentElement.scrollTop = 0;
        return go(ctrl ? { r: -1, c: 0 } : { ...p, c: 0 });
      case "End":
        return go(ctrl ? { r: lastRow, c: colCount - 1 } : { ...p, c: colCount - 1 });
      case "PageDown":
        return go({ ...p, r: Math.max(0, p.r) + page });
      case "PageUp":
        return go({ ...p, r: Math.max(0, p.r - page) });
      case " ":
        if (p.r === -1 && selectable && p.c === 0) return e.preventDefault(), toggleAll();
        if (p.r >= 0 && selectable && (p.c === 0 || e.shiftKey)) return e.preventDefault(), toggleRow(p.r);
        return;
      case "Enter":
      case "F2":
        if (p.r === -1) {
          // Enter sorts a sortable column; F2, or Enter on any other header, moves into its resize handle.
          const col = column(p.c);
          if (e.key === "Enter" && col?.sortable) return e.preventDefault(), sortBy(col.key);
          const handle = target.querySelector<HTMLElement>("[data-resize]");
          if (handle) (e.preventDefault(), handle.focus(), setAnnounce(`Resizing ${column(p.c)?.header}, ${widths[column(p.c)!.key]} pixels. Left and right arrows resize, Enter to finish.`));
          return;
        }
        if (startEdit(p)) e.preventDefault();
        return;
      default:
        if (p.r >= 0 && e.key.length === 1 && !ctrl && !e.altKey && column(p.c)?.editable) {
          e.preventDefault();
          startEdit(p, e.key);
        }
    }
  };

  const pinnedStyle = (c: number): CSSProperties | undefined => {
    if (selectable && c === 0) return { insetInlineStart: 0 };
    if (pinFirstColumn && c === offset) return { insetInlineStart: selectable ? "var(--sui-datagrid-check-width)" : 0 };
    return undefined;
  };
  const pinned = (c: number) => pinnedStyle(c) !== undefined;
  const total = columns.reduce((s, c) => s + widths[c.key]!, 0);

  return (
    <div className={cx("sui-table", "sui-datagrid", className)} data-density={density} style={maxHeight != null ? { maxHeight } : undefined} onScroll={onScroll}>
      <table
        ref={table}
        className="sui-table-table"
        role="grid"
        aria-rowcount={rows.length + 1}
        aria-colcount={colCount}
        aria-multiselectable={selectable || undefined}
        style={{ tableLayout: "fixed", width: selectable ? `calc(${total}px + var(--sui-datagrid-check-width))` : total, minWidth: "100%" }}
        onKeyDown={onKeyDown}
      >
        <caption className="sui-table-caption">{caption}</caption>
        <colgroup>
          {selectable && <col style={{ width: "var(--sui-datagrid-check-width)" }} />}
          {/* The last column takes any room left over, so a resize moves only the edge being dragged. */}
          {columns.map((c, i) => (
            <col key={c.key} style={i < columns.length - 1 ? { width: widths[c.key] } : undefined} />
          ))}
        </colgroup>
        <thead className="sui-table-head">
          <tr aria-rowindex={1}>
            {selectable && (
              <th
                className="sui-table-head-cell sui-datagrid-cell sui-datagrid-check sui-datagrid-pinned"
                data-cell="-1:0"
                tabIndex={tab.r === -1 && tab.c === 0 ? 0 : -1}
                style={{ ...pinnedStyle(0), zIndex: 3 }}
                onClick={toggleAll}
                onFocus={() => setActive({ r: -1, c: 0 })}
              >
                <span role="checkbox" aria-checked={all ? true : some ? "mixed" : false} aria-label="Select all rows" style={{ display: "inline-flex" }}>
                  <CheckMark state={all ? true : some ? "mixed" : false} />
                </span>
              </th>
            )}
            {columns.map((col, i) => {
              const c = i + offset;
              const dir = sort?.key === col.key ? sort.direction : undefined;
              return (
                <th
                  key={col.key}
                  scope="col"
                  className={cx("sui-table-head-cell", "sui-datagrid-cell", pinned(c) && "sui-datagrid-pinned")}
                  data-cell={`-1:${c}`}
                  data-sorted={dir}
                  aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : col.sortable ? "none" : undefined}
                  tabIndex={tab.r === -1 && tab.c === c ? 0 : -1}
                  style={{ position: pinned(c) ? "sticky" : "relative", zIndex: pinned(c) ? 3 : undefined, textAlign: col.align === "end" ? "end" : undefined, ...pinnedStyle(c) }}
                  onFocus={(e) => e.target === e.currentTarget && setActive({ r: -1, c })}
                  onClick={col.sortable ? () => sortBy(col.key) : undefined}
                >
                  {col.sortable ? (
                    // The table's own sort look; the header cell is the grid's tab stop, so this is not a second one.
                    <span className="sui-table-sort" style={{ maxWidth: "100%", overflow: "hidden", flexDirection: col.align === "end" ? "row-reverse" : undefined }}>
                      {col.header}
                      {dir === "desc" ? <ArrowDownIcon size={12} /> : <ArrowUpIcon size={12} />}
                    </span>
                  ) : (
                    <span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis" }}>{col.header}</span>
                  )}
                  <div
                    className="sui-datagrid-resizer"
                    data-resize={col.key}
                    data-dragging={dragging === col.key ? "" : undefined}
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={`Resize ${col.header}`}
                    aria-valuenow={widths[col.key]}
                    aria-valuemin={col.minWidth ?? 64}
                    aria-valuemax={800}
                    tabIndex={-1}
                    onPointerDown={(e) => onResizerDown(e, col.key)}
                    onClick={(e) => e.stopPropagation()}
                  />
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {runs.flatMap((run, ri) => {
            if ("gap" in run) {
              // Spacers come in ones or twos so the rows after them keep their odd and even stripes.
              const n = run.gap % 2 === 1 ? 1 : 2;
              return Array.from({ length: n }, (_, j) => (
                <tr key={`gap-${ri}-${j}`} aria-hidden="true" className="sui-datagrid-spacer" style={{ height: (run.gap * rowHeight) / n }}>
                  <td colSpan={colCount} style={{ padding: 0, border: 0 }} />
                </tr>
              ));
            }
            const r = run.index;
            const row = rows[r]!;
            const key = keys[r]!;
            const on = chosen.has(key);
            return (
              <tr key={key} className="sui-table-row sui-datagrid-row" aria-rowindex={r + 2} aria-selected={selectable ? on : undefined} data-selected={on ? "" : undefined}>
                {selectable && (
                  <td
                    className="sui-table-cell sui-datagrid-cell sui-datagrid-check sui-datagrid-pinned"
                    role="gridcell"
                    data-cell={`${r}:0`}
                    tabIndex={tab.r === r && tab.c === 0 ? 0 : -1}
                    style={pinnedStyle(0)}
                    onClick={() => toggleRow(r)}
                    onFocus={() => setActive({ r, c: 0 })}
                  >
                    <span role="checkbox" aria-checked={on} aria-label={`Select row ${r + 1}`} style={{ display: "inline-flex" }}>
                      <CheckMark state={on} />
                    </span>
                  </td>
                )}
                {columns.map((col, i) => {
                  const c = i + offset;
                  const isEditing = editing?.r === r && editing.c === c;
                  return (
                    <td
                      key={col.key}
                      className={cx("sui-table-cell", "sui-datagrid-cell", pinned(c) && "sui-datagrid-pinned")}
                      role="gridcell"
                      data-cell={`${r}:${c}`}
                      tabIndex={tab.r === r && tab.c === c && !isEditing ? 0 : -1}
                      aria-readonly={columns.some((x) => x.editable) ? !col.editable : undefined}
                      style={{ textAlign: col.align === "end" ? "end" : undefined, overflow: "hidden", textOverflow: "ellipsis", ...pinnedStyle(c) }}
                      onFocus={(e) => e.target === e.currentTarget && setActive({ r, c })}
                      onDoubleClick={() => startEdit({ r, c })}
                    >
                      {/* Hidden, not removed, while the editor covers it, so the row keeps its height and width. */}
                      <span style={isEditing ? { visibility: "hidden" } : undefined}>{col.cell ? col.cell(row) : ((row as Record<string, unknown>)[col.key] as ReactNode)}</span>
                      {isEditing && (
                        <input
                          className="sui-datagrid-editor"
                          aria-label={`${col.header}, row ${r + 1}`}
                          value={editing.text}
                          autoFocus
                          onFocus={(e) => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)}
                          onChange={(e) => setEditing({ ...editing, text: e.target.value })}
                          onBlur={() => commit({ r, c })}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === "Enter") (e.preventDefault(), commit({ r: Math.min(lastRow, r + 1), c }));
                            else if (e.key === "Escape") (e.preventDefault(), cancel());
                            else if (e.key === "Tab") (e.preventDefault(), commit({ r, c: Math.max(0, Math.min(colCount - 1, c + (e.shiftKey ? -1 : 1))) }));
                          }}
                        />
                      )}
                      {col.editable && !isEditing && <span style={visuallyHidden}>, editable</span>}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="sui-table-caption" aria-live="polite">
        {announce}
      </div>
    </div>
  );
}
