"use client";

import { behaviorDefaults } from "./behavior";
import { type CSSProperties, type HTMLAttributes, type ReactNode, useEffect, useRef, useState } from "react";
import { cx } from "./lib";
import { Button } from "./button";
import { Menu, MenuItem, MenuSeparator } from "./menu";
import { useReducedMotion } from "./motion";
import { isRtl } from "./direction";
import { useDir, useSansa } from "./provider";
import { MoreIcon } from "./icon-set";

export interface SwipeAction {
  label: string;
  icon?: ReactNode;
  tone?: "neutral" | "accent" | "danger";
  onSelect: () => void;
}

export interface SwipeActionsProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  children: ReactNode;
  /** Revealed by swiping toward the end (to the right in left-to-right text). */
  start?: SwipeAction[];
  /** Revealed by swiping toward the start (to the left in left-to-right text). */
  end?: SwipeAction[];
  /** Names the More button; include the row's name when there are several rows, e.g. "More actions for Invoice 1042". */
  moreLabel?: string;
  /**
   * A swipe far across the row runs the outermost action of that side on release: the first of start, the last of
   * end (Apple Mail, Android). Default: the influence's (behavior.swipeFullThreshold, off where it is 0).
   */
  fullSwipe?: boolean;
}

/** Menu rows take 16px icons whatever size the swipe buttons draw them at. */
const menuIcon = (icon: ReactNode) => (icon ? <span style={{ display: "inline-flex", width: 16, height: 16, flex: "none" }} aria-hidden="true">{icon}</span> : undefined);

const toneVars = (tone: SwipeAction["tone"] = "neutral") => ({ "--_ab": `var(--sui-swipeactions-${tone}-bg)`, "--_af": `var(--sui-swipeactions-${tone}-fg)` }) as CSSProperties;

/**
 * A row that slides aside to show actions. Past half the actions' width (after a short velocity projection, as
 * antd-mobile does) it stays open; otherwise it springs back. Where the influence has full swipes, a swipe past its
 * share of the row runs the outermost action. The always-visible More menu holds the same actions. Directions follow
 * the text: in right-to-left text start actions are on the right.
 */
export function SwipeActions({ children, start = [], end = [], moreLabel = "More actions", fullSwipe, className, ...props }: SwipeActionsProps) {
  const { behavior } = useSansa();
  const influenceThreshold = behavior.swipeFullThreshold ?? behaviorDefaults.swipeFullThreshold;
  // Off unless the influence or the prop turns it on; a prop on an influence without its own share uses Apple's feel.
  const threshold = fullSwipe === false ? 0 : influenceThreshold > 0 ? influenceThreshold : fullSwipe ? 0.6 : 0;
  const root = useRef<HTMLDivElement>(null);
  const startEl = useRef<HTMLDivElement>(null);
  const endEl = useRef<HTMLDivElement>(null);
  const [x, setX] = useState(0);
  const [dragging, setDragging] = useState(false);
  // The actions stay hidden while the row is shut, so nothing behind it bleeds through its antialiased edges.
  const [revealed, setRevealed] = useState(false);
  const reduce = useReducedMotion();
  const drag = useRef<{ id: number; x0: number; y0: number; from: number; on: boolean; t: number; last: number; v: number; left: number; right: number; width: number; x: number; full: 0 | 1 | -1 } | null>(null);
  const moved = useRef(false);
  // Which screen side is past the full-swipe line (1: the row moved right, -1: left), and the action waiting to run.
  const [full, setFull] = useState<0 | 1 | -1>(0);
  const pending = useRef<SwipeAction | null>(null);
  const natural0 = useRef({ start: 0, end: 0 });

  // The reading direction from SansaUI, or from the row itself where a dir attribute inside sets it. Offsets are on
  // screen (the row moves right for a positive x); which actions a side holds follows the direction.
  const dir = useDir();
  const rtl = () => (root.current ? isRtl(root.current) : dir === "rtl");
  // Widths in screen terms: the start actions sit on the left in LTR and on the right in RTL.
  const widths = () => {
    const s = startEl.current?.scrollWidth ?? 0;
    const e = endEl.current?.scrollWidth ?? 0;
    return rtl() ? { left: e, right: s } : { left: s, right: e };
  };
  // The outermost action on a screen side: moving the row right shows the left side (start in LTR, end in RTL).
  const outermost = (sign: 1 | -1): SwipeAction | undefined => {
    const startSide = (sign === 1) !== rtl();
    return startSide ? start[0] : end[end.length - 1];
  };

  useEffect(() => {
    if (reduce && x === 0 && !dragging) setRevealed(false);
  }, [reduce, x, dragging]);

  // Close on Escape or a press outside while open.
  useEffect(() => {
    if (x === 0) return;
    const away = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setX(0);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setX(0);
    };
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away, true);
      document.removeEventListener("keydown", esc);
    };
  }, [x]);

  const run = (a: SwipeAction) => {
    setX(0);
    a.onSelect();
  };

  const all = [...start, ...end];

  // One side's actions. Dragged past them toward a full swipe, the outermost action stretches with the row, its label
  // kept beside the row's edge; once past the line it covers the others, as Apple Mail's does.
  const renderSide = (side: "start" | "end") => {
    const list = side === "start" ? start : end;
    if (list.length === 0) return null;
    const sign = (side === "start") !== rtl() ? 1 : -1;
    // Measured when the drag began, before anything stretched.
    const natural = natural0.current[side];
    const reach = Math.sign(x) === sign ? Math.abs(x) : 0;
    const stretch = threshold > 0 && reach > natural + 0.5;
    const outer = side === "start" ? 0 : list.length - 1;
    const isFull = full === sign;
    const motion = reduce ? "none" : "max-width 150ms ease-out, padding 150ms ease-out";
    return (
      <div
        ref={side === "start" ? startEl : endEl}
        className="sui-swipeactions-actions"
        data-side={side}
        style={{ [side === "start" ? "insetInlineStart" : "insetInlineEnd"]: 0, width: stretch ? reach : undefined, visibility: revealed ? undefined : "hidden" }}
        aria-hidden="true"
      >
        {list.map((a, i) => {
          const primary = i === outer;
          const style: CSSProperties = { ...toneVars(a.tone), transition: motion };
          if (stretch && primary) Object.assign(style, { flexGrow: 1, justifyContent: side === "start" ? "flex-end" : "flex-start" });
          if (isFull && !primary) Object.assign(style, { maxWidth: 0, minWidth: 0, paddingInline: 0, overflow: "hidden" });
          return (
            <button key={a.label} type="button" tabIndex={-1} className="sui-swipeactions-action" style={style} onClick={() => run(a)}>
              {a.icon && <span className="sui-swipeactions-icon">{a.icon}</span>}
              {a.label}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div ref={root} className={cx("sui-swipeactions", className)} data-open={x !== 0 || undefined} {...props}>
      {renderSide("start")}
      {renderSide("end")}
      <div
        className="sui-swipeactions-content"
        data-dragging={dragging || undefined}
        style={{ "--_x": `${x}px`, ...(reduce ? { transition: "none" } : null) } as CSSProperties}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" && e.button !== 0) return;
          if ((e.target as HTMLElement).closest("button, a, input, select, textarea, [role=button]")) return;
          const w = widths();
          natural0.current = { start: startEl.current?.scrollWidth ?? 0, end: endEl.current?.scrollWidth ?? 0 };
          drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, from: x, on: false, t: e.timeStamp, last: e.clientX, v: 0, ...w, width: root.current?.offsetWidth ?? 0, x, full: 0 };
          moved.current = false;
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          const dx = e.clientX - d.x0;
          const dy = e.clientY - d.y0;
          if (!d.on) {
            // Decide once: sideways movement is a swipe, vertical movement belongs to the page's scroll.
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
            if (Math.abs(dy) > Math.abs(dx)) {
              drag.current = null;
              return;
            }
            d.on = true;
            moved.current = true;
            setDragging(true);
            setRevealed(true);
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          const dt = Math.max(1, e.timeStamp - d.t);
          d.v = (e.clientX - d.last) / dt;
          d.t = e.timeStamp;
          d.last = e.clientX;
          const { left, right, width } = d;
          let next = d.from + dx;
          // Past the actions the row resists, a third as fast, unless a full swipe waits further on.
          const canFull = (sign: 1 | -1) => threshold > 0 && !!outermost(sign);
          if (next > left && !canFull(1)) next = left + (next - left) / 3;
          if (next < -right && !canFull(-1)) next = -right + (next + right) / 3;
          next = Math.max(-width, Math.min(width, next));
          setX(next);
          const over = threshold > 0 && Math.abs(next) >= width * threshold && Math.abs(next) > (next > 0 ? left : right) ? (Math.sign(next) as 1 | -1) : 0;
          // Kept on the drag too: the release can arrive before React renders the last move.
          d.x = next;
          d.full = over && canFull(over) ? over : 0;
          setFull(d.full);
        }}
        onPointerUp={() => {
          const d = drag.current;
          drag.current = null;
          if (!d?.on) return;
          setDragging(false);
          if (d.full !== 0) {
            // A full swipe: the row slides out, then the action runs and the row comes back (or goes, if the action removes it).
            const action = outermost(d.full)!;
            setFull(0);
            if (reduce) return run(action);
            pending.current = action;
            setX(d.full * d.width);
            // In case no transition runs (an influence without one), the action still runs.
            setTimeout(() => {
              if (pending.current !== action) return;
              pending.current = null;
              run(action);
            }, 600);
            return;
          }
          const x = d.x;
          const { left, right } = d;
          // antd-mobile's rule: project the release by its velocity, then snap to the nearest of open left, closed, open right.
          let at = x + d.v * 50;
          at = x > 0 ? Math.max(0, at) : x < 0 ? Math.min(0, at) : 0;
          const stops = [-right, 0, left];
          const target = stops.reduce((best, s) => (Math.abs(s - at) < Math.abs(best - at) ? s : best), 0);
          setX(target);
          if (target === 0 && Math.abs(x) < 0.5) setRevealed(false);
        }}
        onPointerCancel={() => {
          drag.current = null;
          setDragging(false);
          setFull(0);
          setX(0);
        }}
        onTransitionEnd={(e) => {
          if (e.propertyName !== "transform" || dragging) return;
          if (pending.current) {
            const action = pending.current;
            pending.current = null;
            return run(action);
          }
          if (x === 0) setRevealed(false);
        }}
        onClickCapture={(e) => {
          // A swipe never counts as a click on the row, and a tap on an open row closes it.
          if (moved.current) {
            e.stopPropagation();
            e.preventDefault();
            moved.current = false;
          } else if (x !== 0 && !(e.target as HTMLElement).closest("button")) {
            e.stopPropagation();
            setX(0);
          }
        }}
      >
        <div className="sui-swipeactions-body">{children}</div>
        {all.length > 0 && (
          <span className="sui-swipeactions-more">
            <Menu
              align="end"
              trigger={
                <Button variant="ghost" size="sm" iconOnly aria-label={moreLabel}>
                  <MoreIcon />
                </Button>
              }
            >
              {start.map((a) => (
                <MenuItem key={a.label} icon={menuIcon(a.icon)} onClick={() => run(a)}>
                  {a.label}
                </MenuItem>
              ))}
              {start.length > 0 && end.length > 0 && <MenuSeparator />}
              {end.map((a) => (
                <MenuItem key={a.label} icon={menuIcon(a.icon)} onClick={() => run(a)}>
                  {a.label}
                </MenuItem>
              ))}
            </Menu>
          </span>
        )}
      </div>
    </div>
  );
}
