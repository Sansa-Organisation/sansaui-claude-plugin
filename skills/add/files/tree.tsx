"use client";

import { type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode, useMemo, useRef, useState } from "react";
import { cx } from "./lib";
import { ChevronDownIcon } from "./icon-set";

export interface TreeNode {
  id: string;
  label: ReactNode;
  /** What typeahead matches and what announcements say. Without it, the label when it is a string. */
  textValue?: string;
  icon?: ReactNode;
  /** Trailing text such as a count or size. */
  meta?: ReactNode;
  /** What the row reads as, when its visible text would read badly. */
  ariaLabel?: string;
  disabled?: boolean;
  children?: TreeNode[];
}

export interface TreeViewProps {
  items: TreeNode[];
  expanded?: string[];
  defaultExpanded?: string[];
  onExpandedChange?: (ids: string[]) => void;
  /** "single" (default) selects one item; "multiple" adds Shift, Ctrl or Cmd and Space; "none" only navigates. */
  selectionMode?: "none" | "single" | "multiple";
  selected?: string[];
  defaultSelected?: string[];
  onSelectedChange?: (ids: string[]) => void;
  /** A checkbox on each item; parents show mixed when some of their children are checked. */
  checkboxes?: boolean;
  /** Checked leaf ids. */
  checked?: string[];
  defaultChecked?: string[];
  onCheckedChange?: (ids: string[]) => void;
  /** Enter, or a click, on an item. */
  onAction?: (id: string) => void;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  className?: string;
}

/** A visible row: the node with its place in the tree. */
export interface FlatRow<N> {
  node: N;
  level: number;
  parent: string | null;
  setSize: number;
  posInSet: number;
}

/** The rows a reader can reach: every root, and the children of every open parent, in order. */
export function flatten<N extends { id: string; children?: N[] }>(nodes: N[], open: Set<string>, level = 1, parent: string | null = null, out: FlatRow<N>[] = []) {
  nodes.forEach((node, i) => {
    out.push({ node, level, parent, setSize: nodes.length, posInSet: i + 1 });
    if (node.children?.length && open.has(node.id)) flatten(node.children, open, level + 1, node.id, out);
  });
  return out;
}

/** Every node, open or not, by id, with its parent. */
export function indexTree<N extends { id: string; children?: N[] }>(nodes: N[]) {
  const byId = new Map<string, { node: N; parent: string | null }>();
  const walk = (list: N[], parent: string | null) => list.forEach((n) => (byId.set(n.id, { node: n, parent }), n.children && walk(n.children, n.id)));
  walk(nodes, null);
  return byId;
}

export const nodeText = (n: { label?: ReactNode; textValue?: string; id: string }) => n.textValue ?? (typeof n.label === "string" || typeof n.label === "number" ? String(n.label) : n.id);

export function useControlled<V>(value: V | undefined, initial: V, onChange?: (v: V) => void) {
  const [own, setOwn] = useState(initial);
  const current = value === undefined ? own : value;
  return [current, (next: V) => (value === undefined ? setOwn(next) : undefined, onChange?.(next))] as const;
}

/** Typing a few letters jumps to the next row whose text starts with them; the buffer clears after half a second. */
export function useTypeahead() {
  const buffer = useRef("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  return (key: string, texts: string[], from: number): number => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => (buffer.current = ""), 500);
    // Pressing the same letter again cycles through the rows that start with it.
    const repeat = buffer.current.length > 0 && [...buffer.current].every((c) => c === key.toLowerCase());
    buffer.current = repeat ? key.toLowerCase() : buffer.current + key.toLowerCase();
    const start = repeat || buffer.current.length === 1 ? from + 1 : from;
    for (let k = 0; k < texts.length; k++) {
      const i = (start + k) % texts.length;
      if (texts[i]!.toLowerCase().startsWith(buffer.current)) return i;
    }
    return -1;
  };
}

export const Chevron = () => <ChevronDownIcon />;

/** The checkbox's look without its own role: the row carries aria-checked. */
export function CheckMark({ state }: { state: boolean | "mixed" }) {
  const on = state === true ? "" : undefined;
  const mixed = state === "mixed" ? "" : undefined;
  return (
    <span className="sui-checkbox" data-checked={on} data-indeterminate={mixed} data-unchecked={state === false ? "" : undefined} aria-hidden="true">
      <svg viewBox="0 0 16 16" className="sui-checkbox-indicator" data-checked={on} data-indeterminate={mixed}>
        {state === "mixed" ? <path d="M4 8h8" pathLength={24} /> : <path d="M3.5 8.5l3 3 6-7" pathLength={24} />}
      </svg>
    </span>
  );
}

/** Leaves under a node (the node itself when it has no children), skipping disabled ones. */
export function leavesOf<N extends { id: string; disabled?: boolean; children?: N[] }>(n: N): string[] {
  if (n.disabled) return [];
  return n.children?.length ? n.children.flatMap(leavesOf) : [n.id];
}

/**
 * Nested items that open and close, following the WAI-ARIA tree pattern: arrow keys move, open and close, Home and
 * End jump, typing finds an item. Select one or several, or check items with mixed parents.
 */
export function TreeView({
  items,
  expanded: expandedProp,
  defaultExpanded = [],
  onExpandedChange,
  selectionMode = "single",
  selected: selectedProp,
  defaultSelected = [],
  onSelectedChange,
  checkboxes,
  checked: checkedProp,
  defaultChecked = [],
  onCheckedChange,
  onAction,
  className,
  ...aria
}: TreeViewProps) {
  const [expanded, setExpanded] = useControlled(expandedProp, defaultExpanded, onExpandedChange);
  const [selected, setSelected] = useControlled(selectedProp, defaultSelected, onSelectedChange);
  const [checked, setChecked] = useControlled(checkedProp, defaultChecked, onCheckedChange);
  const open = useMemo(() => new Set(expanded), [expanded]);
  const byId = useMemo(() => indexTree(items), [items]);
  const rows = useMemo(() => flatten(items, open), [items, open]);
  const chosen = new Set(selected);
  const ticked = new Set(checked);
  const refs = useRef(new Map<string, HTMLElement>());
  const typeahead = useTypeahead();
  const anchor = useRef<string | null>(null);

  // The one tab stop: the last focused row, else the first selected one, else the first row. A row hidden inside a
  // closed parent hands the tab stop to that parent.
  const [focusId, setFocusId] = useState<string | null>(null);
  const visible = (id: string | null): string | null => {
    let cur = id;
    while (cur && !rows.some((r) => r.node.id === cur)) cur = byId.get(cur)?.parent ?? null;
    return cur;
  };
  const tabStop = visible(focusId) ?? visible(selected[0] ?? null) ?? rows[0]?.node.id ?? null;

  const focus = (id: string) => {
    setFocusId(id);
    refs.current.get(id)?.focus();
  };
  const setOpen = (id: string, on: boolean) => {
    if (open.has(id) === on) return;
    setExpanded(on ? Array.from(new Set([...expanded, id])) : expanded.filter((x) => x !== id));
  };

  const checkState = (n: TreeNode): boolean | "mixed" => {
    const leaves = leavesOf(n);
    const count = leaves.filter((id) => ticked.has(id)).length;
    if (leaves.length === 0) return ticked.has(n.id);
    return count === 0 ? false : count === leaves.length ? true : "mixed";
  };
  const toggleCheck = (n: TreeNode) => {
    if (n.disabled) return;
    const leaves = leavesOf(n);
    const on = checkState(n) !== true;
    setChecked(on ? Array.from(new Set([...checked, ...leaves])) : checked.filter((id) => !leaves.includes(id)));
  };

  const select = (id: string, how: "only" | "toggle" | "add" | "range") => {
    if (selectionMode === "none" || byId.get(id)?.node.disabled) return;
    if (selectionMode === "single" || how === "only") (setSelected([id]), (anchor.current = id));
    else if (how === "toggle") (setSelected(chosen.has(id) ? selected.filter((x) => x !== id) : [...selected, id]), (anchor.current = id));
    else if (how === "add") setSelected(chosen.has(id) ? selected : [...selected, id]);
    else {
      const a = rows.findIndex((r) => r.node.id === (anchor.current ?? id));
      const b = rows.findIndex((r) => r.node.id === id);
      const [lo, hi] = a < b ? [a, b] : [b, a];
      setSelected(rows.slice(Math.max(lo, 0), hi + 1).filter((r) => !r.node.disabled).map((r) => r.node.id));
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLElement>, index: number) => {
    const row = rows[index]!;
    const { node } = row;
    const hasKids = !!node.children?.length;
    const go = (i: number) => {
      const next = rows[i];
      if (!next) return;
      focus(next.node.id);
      if (e.shiftKey && selectionMode === "multiple") select(next.node.id, "add");
    };
    const mod = e.metaKey || e.ctrlKey;
    switch (e.key) {
      case "ArrowDown":
        return e.preventDefault(), go(index + 1);
      case "ArrowUp":
        return e.preventDefault(), go(index - 1);
      case "ArrowRight":
        e.preventDefault();
        if (hasKids && !open.has(node.id)) return setOpen(node.id, true);
        if (hasKids) return go(index + 1);
        return;
      case "ArrowLeft":
        e.preventDefault();
        if (hasKids && open.has(node.id)) return setOpen(node.id, false);
        if (row.parent) return focus(row.parent);
        return;
      case "Home":
        return e.preventDefault(), go(0);
      case "End":
        return e.preventDefault(), go(rows.length - 1);
      case "*": {
        e.preventDefault();
        const siblings = (row.parent ? byId.get(row.parent)!.node.children! : items).filter((s) => s.children?.length).map((s) => s.id);
        return setExpanded(Array.from(new Set([...expanded, ...siblings])));
      }
      case "Enter":
        e.preventDefault();
        if (checkboxes) toggleCheck(node);
        else if (selectionMode === "single") select(node.id, "only");
        else if (hasKids && selectionMode === "none") setOpen(node.id, !open.has(node.id));
        return onAction?.(node.id);
      case " ":
        e.preventDefault();
        if (checkboxes) return toggleCheck(node);
        if (selectionMode === "multiple") return select(node.id, e.shiftKey ? "range" : "toggle");
        if (selectionMode === "single") return select(node.id, "only");
        return hasKids ? setOpen(node.id, !open.has(node.id)) : undefined;
      default:
        if (mod && e.key.toLowerCase() === "a" && selectionMode === "multiple") {
          e.preventDefault();
          return setSelected(rows.filter((r) => !r.node.disabled).map((r) => r.node.id));
        }
        if (e.key.length === 1 && !mod && !e.altKey && /\S/.test(e.key)) {
          const i = typeahead(e.key, rows.map((r) => nodeText(r.node)), index);
          if (i >= 0) (e.preventDefault(), focus(rows[i]!.node.id));
        }
    }
  };

  const onClick = (e: MouseEvent<HTMLElement>, row: FlatRow<TreeNode>) => {
    const { node } = row;
    setFocusId(node.id);
    if (node.disabled) return;
    if ((e.target as Element).closest(".sui-tree-toggle")) return setOpen(node.id, !open.has(node.id));
    if (checkboxes) toggleCheck(node);
    else if (selectionMode === "multiple") select(node.id, e.shiftKey ? "range" : e.metaKey || e.ctrlKey ? "toggle" : "only");
    else if (selectionMode === "single") select(node.id, "only");
    else if (node.children?.length) setOpen(node.id, !open.has(node.id));
    onAction?.(node.id);
  };

  return (
    <div className={cx("sui-tree", className)} role="tree" aria-multiselectable={selectionMode === "multiple" || checkboxes ? true : undefined} {...aria}>
      {rows.map((row, i) => {
        const { node } = row;
        const hasKids = !!node.children?.length;
        const isOpen = hasKids && open.has(node.id);
        const on = selectionMode !== "none" && chosen.has(node.id);
        const state = checkboxes ? checkState(node) : undefined;
        return (
          <div
            key={node.id}
            ref={(el) => {
              if (el) refs.current.set(node.id, el);
              else refs.current.delete(node.id);
            }}
            role="treeitem"
            className="sui-tree-item"
            style={{ "--_lvl": row.level } as CSSProperties}
            tabIndex={node.id === tabStop ? 0 : -1}
            aria-label={node.ariaLabel}
            aria-level={row.level}
            aria-setsize={row.setSize}
            aria-posinset={row.posInSet}
            aria-expanded={hasKids ? isOpen : undefined}
            aria-selected={selectionMode !== "none" && !checkboxes ? on : undefined}
            aria-checked={state}
            aria-disabled={node.disabled || undefined}
            data-selected={on ? "" : undefined}
            data-active={on && selectionMode === "single" ? "" : undefined}
            data-expanded={isOpen ? "" : undefined}
            data-disabled={node.disabled ? "" : undefined}
            onKeyDown={(e) => onKeyDown(e, i)}
            onClick={(e) => onClick(e, row)}
            onFocus={(e) => e.target === e.currentTarget && setFocusId(node.id)}
          >
            <span className="sui-tree-toggle" data-expanded={isOpen ? "" : undefined} aria-hidden="true">
              {hasKids && <Chevron />}
            </span>
            {state !== undefined && (
              <span className="sui-tree-check">
                <CheckMark state={state} />
              </span>
            )}
            {node.icon && (
              <span className="sui-tree-icon" aria-hidden="true">
                {node.icon}
              </span>
            )}
            <span className="sui-tree-label">{node.label}</span>
            {node.meta != null && <span className="sui-tree-meta"><bdi>{node.meta}</bdi></span>}
          </div>
        );
      })}
    </div>
  );
}
