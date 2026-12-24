"use client";

import { type CSSProperties, Fragment, type KeyboardEvent, type PointerEvent, type ReactNode, useId, useRef, useState } from "react";
import { cx } from "./lib";
import { DragIcon } from "./icon-set";
import { useMediaQuery } from "./media-query";

export interface ResizablePanel {
  id: string;
  content: ReactNode;
  /** Names the panel; the handle after it is announced as "Resize <label>". */
  label: string;
  /** Percent of the group. Panels without one share what is left. */
  defaultSize?: number;
  /** Percent. Default 10. */
  minSize?: number;
  /** Percent. Default 100. */
  maxSize?: number;
  /** Enter on the handle next to it collapses it to nothing and restores it. */
  collapsible?: boolean;
}

export interface ResizableProps {
  /** Two or three panels. */
  panels: ResizablePanel[];
  /** "horizontal" puts the panels side by side, "vertical" stacks them. Default "horizontal". */
  orientation?: "horizontal" | "vertical";
  /** Percent moved per arrow key. Default 5. */
  step?: number;
  onSizesChange?: (sizes: number[]) => void;
  className?: string;
}

const round = (n: number) => Math.round(n * 100) / 100;

function initialSizes(panels: ResizablePanel[]) {
  const given = panels.reduce((sum, p) => sum + (p.defaultSize ?? 0), 0);
  const free = panels.filter((p) => p.defaultSize == null).length;
  return panels.map((p) => p.defaultSize ?? (free ? Math.max(0, 100 - given) / free : 0));
}

/**
 * Panels split by handles that drag to resize, following the WAI-ARIA window splitter pattern: each handle is a
 * focusable separator whose value is the size of the panel before it. Arrow keys resize, Home and End go to the limits,
 * Enter collapses a collapsible panel and restores it.
 */
export function Resizable({ panels, orientation = "horizontal", step = 5, onSizesChange, className }: ResizableProps) {
  const base = useId();
  const root = useRef<HTMLDivElement>(null);
  const [sizes, setSizesState] = useState(() => initialSizes(panels));
  const [dragging, setDragging] = useState<number | null>(null);
  const restore = useRef<Record<number, number>>({});
  const drag = useRef<{ index: number; start: number; sizes: number[]; avail: number } | null>(null);
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const horizontal = orientation === "horizontal";
  const min = (i: number) => panels[i]?.minSize ?? 10;
  const max = (i: number) => panels[i]?.maxSize ?? 100;

  const setSizes = (next: number[]) => {
    const rounded = next.map(round);
    setSizesState(rounded);
    onSizesChange?.(rounded);
  };

  /** Moves the handle after panel i to give panel i `want` percent, within both neighbours' limits. */
  const sizeFor = (from: number[], i: number, want: number, allowCollapse: boolean) => {
    const pair = from[i]! + from[i + 1]!;
    let a = Math.min(Math.max(want, min(i)), max(i));
    if (allowCollapse && panels[i]?.collapsible && want < min(i) / 2) a = 0;
    let b = pair - a;
    const bMin = allowCollapse && panels[i + 1]?.collapsible && b < min(i + 1) / 2 ? 0 : min(i + 1);
    b = Math.min(Math.max(b, bMin), max(i + 1));
    a = pair - b;
    const next = [...from];
    next[i] = a;
    next[i + 1] = b;
    return next;
  };

  const toggle = (i: number) => {
    // Enter collapses the panel before the handle, or the one after it when only that one collapses.
    const target = panels[i]?.collapsible ? i : panels[i + 1]?.collapsible ? i + 1 : null;
    if (target === null) return;
    const other = target === i ? i + 1 : i;
    const next = [...sizes];
    if (sizes[target]! > 0) {
      restore.current[target] = sizes[target]!;
      next[other] = sizes[other]! + sizes[target]!;
      next[target] = 0;
    } else {
      const back = Math.min(restore.current[target] ?? panels[target]?.defaultSize ?? min(target), sizes[other]! - min(other));
      next[target] = back;
      next[other] = sizes[other]! - back;
    }
    setSizes(next);
  };

  const onKeyDown = (i: number) => (e: KeyboardEvent<HTMLDivElement>) => {
    const rtl = horizontal && getComputedStyle(e.currentTarget).direction === "rtl";
    const less = horizontal ? (rtl ? "ArrowRight" : "ArrowLeft") : "ArrowUp";
    const more = horizontal ? (rtl ? "ArrowLeft" : "ArrowRight") : "ArrowDown";
    let next: number[] | null = null;
    if (e.key === less) next = sizeFor(sizes, i, sizes[i]! - step, false);
    else if (e.key === more) next = sizeFor(sizes, i, sizes[i]! + step, false);
    else if (e.key === "Home") next = sizeFor(sizes, i, 0, false);
    else if (e.key === "End") next = sizeFor(sizes, i, 100, false);
    else if (e.key === "Enter") {
      e.preventDefault();
      toggle(i);
      return;
    }
    if (next) {
      e.preventDefault();
      setSizes(next);
    }
  };

  const onPointerDown = (i: number) => (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !root.current) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus();
    const box = root.current.getBoundingClientRect();
    const handles = Array.from(root.current.children).filter((c) => c.classList.contains("sui-resizable-handle"));
    const handleSpace = handles.reduce((sum, h) => sum + (horizontal ? (h as HTMLElement).offsetWidth : (h as HTMLElement).offsetHeight), 0);
    drag.current = { index: i, start: horizontal ? e.clientX : e.clientY, sizes, avail: Math.max(1, (horizontal ? box.width : box.height) - handleSpace) };
    setDragging(i);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const rtl = horizontal && getComputedStyle(e.currentTarget).direction === "rtl";
    const moved = ((horizontal ? e.clientX : e.clientY) - d.start) * (rtl ? -1 : 1);
    setSizes(sizeFor(d.sizes, d.index, d.sizes[d.index]! + (moved / d.avail) * 100, true));
  };

  const endDrag = () => {
    if (!drag.current) return;
    drag.current = null;
    setDragging(null);
  };

  const isDragging = dragging !== null ? "" : undefined;
  return (
    <div
      ref={root}
      className={cx("sui-resizable", className)}
      data-orientation={orientation}
      // Under reduced motion panels collapse and restore at once.
      style={reduceMotion ? ({ "--sui-resizable-motion": "0ms" } as CSSProperties) : undefined}
    >
      {panels.map((panel, i) => {
        const id = `${base}-${panel.id}`;
        const collapsed = sizes[i] === 0;
        return (
          <Fragment key={panel.id}>
            <div
              id={id}
              className="sui-resizable-panel"
              role="group"
              aria-label={panel.label}
              data-dragging={isDragging}
              inert={collapsed || undefined}
              style={{ flex: `${sizes[i]} 1 0px` }}
            >
              {panel.content}
            </div>
            {i < panels.length - 1 && (
              <div
                className="sui-resizable-handle"
                role="separator"
                tabIndex={0}
                aria-orientation={horizontal ? "vertical" : "horizontal"}
                aria-controls={id}
                aria-label={`Resize ${panel.label}`}
                aria-valuenow={Math.round(sizes[i]!)}
                aria-valuemin={panel.collapsible ? 0 : min(i)}
                aria-valuemax={Math.round(Math.min(max(i), sizes[i]! + sizes[i + 1]! - (panels[i + 1]?.collapsible ? 0 : min(i + 1))))}
                data-dragging={dragging === i ? "" : undefined}
                onKeyDown={onKeyDown(i)}
                onPointerDown={onPointerDown(i)}
                onPointerMove={onPointerMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                onLostPointerCapture={endDrag}
              >
                <span className="sui-resizable-grip" data-dragging={dragging === i ? "" : undefined} aria-hidden="true">
                  <DragIcon size={12} />
                </span>
              </div>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}
