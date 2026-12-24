"use client";

import { type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { cx } from "./lib";
import { useControlled } from "./tree";
import { DragIcon } from "./icon-set";

export interface ReorderListProps<T> {
  items?: T[];
  defaultItems?: T[];
  onItemsChange?: (items: T[]) => void;
  getKey: (item: T) => string;
  /** A short name, for the handle and announcements. */
  getLabel: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  "aria-label": string;
  className?: string;
}

const moveTo = <T,>(list: T[], from: number, to: number) => {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item!);
  return next;
};

/**
 * A list you put in order. Drag a row by its handle, or focus the handle and press Space to pick the item up, the
 * arrow keys to move it, Space to drop and Escape to put it back. Every step is announced.
 */
export function ReorderList<T>({ items: itemsProp, defaultItems = [], onItemsChange, getKey, getLabel, renderItem, className, ...aria }: ReorderListProps<T>) {
  const [items, setItems] = useControlled(itemsProp, defaultItems, onItemsChange);
  const [announce, setAnnounce] = useState("");
  const hint = useId();
  const handles = useRef(new Map<string, HTMLButtonElement>());
  const list = useRef<HTMLUListElement>(null);
  const n = items.length;

  /* ---------------------------------------------------------- keyboard --------------------------------------------- */
  const [held, setHeldState] = useState<{ key: string; from: number; order: T[] } | null>(null);
  // Keys can arrive faster than React renders: read and write the latest order and held item through refs.
  const latest = useRef(items);
  latest.current = items;
  const heldRef = useRef(held);
  heldRef.current = held;
  const setHeld = (next: typeof held) => ((heldRef.current = next), setHeldState(next));
  const commit = (next: T[]) => ((latest.current = next), setItems(next));
  const refocus = (key: string) => requestAnimationFrame(() => handles.current.get(key)?.focus());

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>, item: T) => {
    const key = getKey(item);
    const label = getLabel(item);
    const items = latest.current;
    const index = items.findIndex((x) => getKey(x) === key);
    const held = heldRef.current;
    if (!held || held.key !== key) {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setHeld({ key, from: index, order: items });
        setAnnounce(`Picked up ${label}, position ${index + 1} of ${n}. Use the up and down arrows to move it, Space to drop, Escape to cancel.`);
      }
      return;
    }
    if (e.key === "Tab") return;
    e.preventDefault();
    if (e.key === " " || e.key === "Enter") {
      setHeld(null);
      setAnnounce(`${label} dropped at position ${index + 1} of ${n}.`);
      return;
    }
    if (e.key === "Escape") {
      commit(held.order);
      setHeld(null);
      setAnnounce(`Cancelled. ${label} is back at position ${held.from + 1} of ${n}.`);
      return refocus(key);
    }
    const to = e.key === "ArrowUp" ? index - 1 : e.key === "ArrowDown" ? index + 1 : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : index;
    if (to === index || to < 0 || to >= n) return;
    commit(moveTo(items, index, to));
    setAnnounce(`${label}, position ${to + 1} of ${n}.`);
    refocus(key);
  };

  /* ---------------------------------------------------------- pointer ---------------------------------------------- */
  const [drag, setDrag] = useState<{ key: string; from: number; y0: number; dy: number; to: number } | null>(null);
  const dragRef = useRef(drag);
  dragRef.current = drag;

  /** The index the dragged row would land at: before the first other row whose middle is below the pointer. */
  const slotAt = (y: number, key: string) => {
    const rows = [...(list.current?.querySelectorAll<HTMLElement>("[data-key]") ?? [])].filter((el) => el.dataset.key !== key);
    const i = rows.findIndex((el) => {
      const r = el.getBoundingClientRect();
      return y < r.top + r.height / 2;
    });
    return i < 0 ? rows.length : i;
  };

  useEffect(() => {
    if (!drag) return;
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (d) setDrag({ ...d, dy: e.clientY - d.y0, to: slotAt(e.clientY, d.key) });
    };
    const onUp = (e: PointerEvent) => {
      const d = dragRef.current;
      setDrag(null);
      if (!d || e.type === "pointercancel") return;
      const item = items[d.from];
      if (item && d.to !== d.from) {
        commit(moveTo(items, d.from, d.to));
        setAnnounce(`${getLabel(item)} moved to position ${d.to + 1} of ${n}.`);
      }
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [drag !== null]);

  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>, key: string, index: number) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.focus();
    setDrag({ key, from: index, y0: e.clientY, dy: 0, to: index });
  };

  /** Where the landing line goes: the top edge of the row it would land before, or the bottom of the last row. */
  const dropTop = (() => {
    if (!drag || drag.to === drag.from || !list.current) return null;
    const rows = [...list.current.querySelectorAll<HTMLElement>("[data-key]")].filter((el) => el.dataset.key !== drag.key);
    const base = list.current.offsetTop;
    const target = rows[drag.to];
    if (target) return base + target.offsetTop;
    const last = rows[rows.length - 1];
    return last ? base + last.offsetTop + last.offsetHeight : null;
  })();

  return (
    <div className={cx("sui-reorderlist", className)}>
      <ul ref={list} className="sui-reorderlist-list" aria-label={aria["aria-label"]}>
        {items.map((item, i) => {
          const key = getKey(item);
          const moving = held?.key === key || drag?.key === key;
          return (
            <li
              key={key}
              data-key={key}
              className="sui-reorderlist-row"
              data-dragging={moving ? "" : undefined}
              style={drag?.key === key ? { transform: `translateY(${drag.dy}px)`, transition: "none" } : undefined}
            >
              <button
                ref={(el) => {
                  if (el) handles.current.set(key, el);
                  else handles.current.delete(key);
                }}
                type="button"
                className="sui-reorderlist-handle"
                data-dragging={moving ? "" : undefined}
                aria-label={`Reorder ${getLabel(item)}`}
                aria-roledescription="sortable handle"
                aria-describedby={hint}
                aria-pressed={held?.key === key}
                onKeyDown={(e) => onKeyDown(e, item)}
                onPointerDown={(e) => onPointerDown(e, key, i)}
                onBlur={() => {
                  if (held?.key === key) (setHeld(null), setAnnounce(`${getLabel(item)} dropped at position ${i + 1} of ${n}.`));
                }}
              >
                <DragIcon />
              </button>
              <div className="sui-reorderlist-content">{renderItem(item)}</div>
            </li>
          );
        })}
      </ul>
      {dropTop != null && <div className="sui-reorderlist-drop" style={{ top: dropTop }} aria-hidden="true" />}
      <span id={hint} hidden>
        Press Space to pick up, the arrow keys to move, Space to drop, Escape to cancel.
      </span>
      <div className="sui-reorderlist-live" aria-live="assertive" aria-atomic="true">
        {announce}
      </div>
    </div>
  );
}
