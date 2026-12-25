"use client";

import { type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode, useCallback, useLayoutEffect, useRef, useState } from "react";
import { CountBadge } from "./badge";
import { cx } from "./lib";
import { inlineStep, isRtl } from "./direction";
import { MoreIcon } from "./icon-set";
import { Menu, MenuItem } from "./menu";
import { readNumber } from "./motion";
import { readSpring, useLoop } from "./playful";
import { useReducedMotion } from "./reduced-motion";
import { type Spring, spring, stepSpring, tune } from "./spring-model";
import { covered, itemAt, openSpan, type Span, spanUnder, splitItems } from "./tabbar-model";
import { useControlled } from "./tree";

export interface TabBarItem {
  value: string;
  /** One word, two at most. Always shown: icons alone make people guess. */
  label: string;
  icon: ReactNode;
  /** Shown instead of `icon` while the item is current, such as a filled version. */
  selectedIcon?: ReactNode;
  /** With an address the item is a link, so it opens in a new tab and works before scripts load. */
  href?: string;
  /** How many are waiting, or true for a dot with no number. */
  badge?: number | true;
}

export interface TabBarProps {
  /** The places in the app, most used first. Past `max` the rest go behind More. */
  items: TabBarItem[];
  /** The current place, when you keep it yourself. */
  value?: string;
  /** The current place at first. Default: the first item. */
  defaultValue?: string;
  /** Called when another place is chosen. */
  onValueChange?: (value: string) => void;
  /** Called when the current item is pressed again. Apps scroll the page back to its top here. */
  onReselect?: (value: string) => void;
  /** How many places the bar has, More included. Default 5. */
  max?: number;
  /** "fixed" keeps it at the bottom of the window, clear of a phone's home bar. Default "static". */
  position?: "static" | "fixed";
  /** Names the bar for screen readers. Default "Main". */
  "aria-label"?: string;
  /** What a badge says after the label. Default "3 new", or "New" for a dot. */
  badgeLabel?: (badge: number | true, item: TabBarItem) => string;
  /** The word on the last item when there are more than fit. Default "More". */
  moreLabel?: string;
  className?: string;
}

const MORE = "\u0000more";
/** Badges hang over the edge of an item, so the windows are cut with this much to spare. */
const SPILL = 16;
const holed = (a: number, b: number) => {
  const l = `${a.toFixed(2)}px`, r = `${b.toFixed(2)}px`, top = `${-SPILL}px`, low = `calc(100% + ${SPILL}px)`, end = low;
  return `polygon(evenodd, ${top} ${top}, ${end} ${top}, ${end} ${low}, ${top} ${low}, ${top} ${top}, ${l} ${top}, ${r} ${top}, ${r} ${low}, ${l} ${low}, ${l} ${top})`;
};

/**
 * The bottom bar of a phone app: up to five places, each an icon with its word. The selection flows from one to the
 * next like a drop, its front edge ahead of its back, and the icons take the new color exactly where it passes. Hold
 * the bar and slide to run along it, and let go where you want to be.
 *
 * It is navigation: a list of links or buttons in a named nav, the current one marked for screen readers. Tab reaches
 * each, and Left, Right, Home and End move between them. For views inside one page use Tabs, for a choice in a form
 * ToggleGroup, and for a desktop app Sidebar.
 */
export function TabBar({ items, value, defaultValue, onValueChange, onReselect, max = 5, position = "static", "aria-label": label = "Main", badgeLabel = (b) => (b === true ? "New" : `${b} new`), moreLabel = "More", className }: TabBarProps) {
  const [current, setCurrent] = useControlled(value, defaultValue ?? items[0]?.value ?? "", onValueChange);
  const { shown, rest } = splitItems(items, max);
  const inRest = rest.some((r) => r.value === current);
  const cells = rest.length ? [...shown, { value: MORE, label: moreLabel, icon: <MoreIcon size={22} /> } as TabBarItem] : shown;
  const at = inRest ? cells.length - 1 : cells.findIndex((c) => c.value === current);
  const reduced = useReducedMotion();

  const bar = useRef<HTMLElement | null>(null);
  const pool = useRef<HTMLDivElement>(null);
  const ink = useRef<HTMLDivElement>(null);
  const faces = useRef<(HTMLElement | null)[]>([]);
  const spans = useRef<{ bar: number; items: Span[]; pool: number; radius: string }>({ bar: 0, items: [], pool: 400, radius: "0px" });
  const edges = useRef<{ a: Spring; b: Spring } | null>(null);
  /** While it flows both sets of colors are drawn, each through its own window. At rest there is one. */
  const [flows, setFlows] = useState(false);

  const paint = useCallback(() => {
    const e = edges.current, s = spans.current;
    if (!e || !pool.current) return;
    const open = openSpan({ a: e.a.x, b: e.b.x }, 18);
    // Items wider than the selection center it in them.
    const inset = Math.max(0, ((s.items[0] ? s.items[0].b - s.items[0].a : 0) - s.pool) / 2);
    const p = openSpan({ a: open.a + inset, b: open.b - inset }, 12);
    pool.current.style.clipPath = `inset(0 ${(s.bar - p.b).toFixed(2)}px 0 ${p.a.toFixed(2)}px round ${s.radius})`;
    if (ink.current) {
      const box = ink.current.offsetLeft;
      ink.current.style.clipPath = `inset(${-SPILL}px ${(s.bar - open.b - box).toFixed(2)}px ${-SPILL}px ${(open.a - box).toFixed(2)}px)`;
    }
    faces.current.forEach((face, i) => {
      if (!face) return;
      const hole = s.items[i] && covered(s.items[i]!, open);
      // The colors at rest are cut away where the new ones show, so no icon is ever drawn twice.
      face.style.clipPath = ink.current && hole ? holed(hole.a, hole.b) : "";
    });
  }, []);

  const { wake, stop } = useLoop((ms) => {
    const e = edges.current, el = bar.current;
    if (!e || !el) return false;
    const spec = readSpring(el), forward = e.a.to + e.b.to > e.a.x + e.b.x;
    // The edge in front is pulled harder than the one behind, so the drop stretches on its way and closes up on arrival.
    const front = tune(spec, 1.5, 0.12), back = tune(spec, 0.62, 0.04);
    const m = stepSpring(e.a, forward ? back : front, ms, 0.1), n = stepSpring(e.b, forward ? front : back, ms, 0.1);
    paint();
    if (!m && !n && !hold.current?.slides) setFlows(false);
    return m || n;
  });

  const measure = useCallback(() => {
    const el = bar.current;
    if (!el) return;
    const box = el.getBoundingClientRect(), k = box.width ? el.offsetWidth / box.width : 1;
    spans.current = {
      bar: el.clientWidth,
      pool: readNumber(el, "--sui-surfaces-pool-max", 400),
      radius: getComputedStyle(el).getPropertyValue("--sui-surfaces-pool-radius").trim() || "0px",
      items: Array.from(el.querySelectorAll(":scope > ul > li"), (li) => {
        const r = li.getBoundingClientRect();
        return { a: (r.left - box.left) * k, b: (r.right - box.left) * k };
      }),
    };
  }, []);

  const jump = useCallback(() => {
    stop();
    const to = spans.current.items[at];
    if (to) edges.current = { a: spring(to.a), b: spring(to.b) };
    setFlows(false);
    paint();
  }, [at, paint, stop]);

  const last = useRef(at);
  useLayoutEffect(() => {
    const moved = last.current !== at;
    last.current = at;
    measure();
    const to = spans.current.items[at], e = edges.current;
    if (!to) return;
    if (!e || !moved || reduced) return jump();
    e.a.to = to.a;
    e.b.to = to.b;
    setFlows(true);
    wake();
  }, [at, cells.length, jump, measure, reduced, wake]);
  // Drawn before the first frame of a movement, once both sets of colors are there.
  useLayoutEffect(paint);

  const jumpNow = useRef(jump);
  jumpNow.current = jump;
  const setBar = useCallback((el: HTMLElement | null) => {
    bar.current = el;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      measure();
      jumpNow.current();
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      bar.current = null;
    };
  }, [measure]);

  const choose = (next: string) => (next === current ? onReselect?.(next) : setCurrent(next));

  /* Hold and slide along the bar. */
  const hold = useRef<{ id: number; x: number; y: number; slides: boolean } | null>(null);
  const quiet = useRef(false);
  const down = (e: PointerEvent) => {
    quiet.current = false;
    if (e.button === 0 && e.isPrimary) hold.current = { id: e.pointerId, x: e.clientX, y: e.clientY, slides: false };
  };
  const move = (e: PointerEvent) => {
    const h = hold.current, el = bar.current;
    if (!h || !el || h.id !== e.pointerId) return;
    if (!h.slides) {
      if (Math.abs(e.clientX - h.x) < 8 || Math.abs(e.clientX - h.x) < Math.abs(e.clientY - h.y)) return;
      h.slides = true;
      quiet.current = true;
      el.setPointerCapture(e.pointerId);
      setFlows(true);
    }
    const box = el.getBoundingClientRect(), s = spans.current, x = (e.clientX - box.left) * (box.width ? el.offsetWidth / box.width : 1);
    const span = spanUnder(x, s.items[0] ? s.items[0].b - s.items[0].a : 0, s.bar), ed = (edges.current ??= { a: spring(span.a), b: spring(span.b) });
    ed.a.to = span.a;
    ed.b.to = span.b;
    if (reduced) {
      Object.assign(ed.a, { x: span.a, v: 0 });
      Object.assign(ed.b, { x: span.b, v: 0 });
      paint();
    } else wake();
  };
  const up = (e: PointerEvent) => {
    const h = hold.current, el = bar.current;
    hold.current = null;
    if (!h?.slides || !el) return;
    setTimeout(() => (quiet.current = false), 0);
    const box = el.getBoundingClientRect(), s = spans.current;
    const i = e.type === "pointercancel" ? at : itemAt((e.clientX - box.left) * (box.width ? el.offsetWidth / box.width : 1), s.items), to = cells[i];
    const back = s.items[at], ed = edges.current;
    if (to && i !== at) {
      if (to.value === MORE) el.querySelectorAll<HTMLElement>(":scope > ul > li > *")[i]?.click();
      else {
        const link = to.href ? el.querySelectorAll<HTMLElement>(":scope > ul > li > *")[i] : null;
        quiet.current = false;
        if (link) return link.click();
        return choose(to.value);
      }
    }
    if (back && ed) {
      ed.a.to = back.a;
      ed.b.to = back.b;
      if (reduced) jump();
      else wake();
    }
  };

  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    const by = inlineStep(e.key, isRtl(e.currentTarget)), all = Array.from(bar.current?.querySelectorAll<HTMLElement>(":scope > ul > li > *") ?? []);
    const from = all.indexOf(document.activeElement as HTMLElement), to = by ? from + by : e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : -1;
    if (from < 0 || !all[to]) return;
    e.preventDefault();
    all[to]!.focus();
  };

  const face = (it: TabBarItem, on: boolean, i?: number) => (
    <span className="sui-surfaces-bar-face" ref={i === undefined ? undefined : (el) => void (faces.current[i] = el)}>
      <CountBadge count={typeof it.badge === "number" ? it.badge : 0} dot={it.badge === true} aria-hidden="true">
        <span className="sui-surfaces-bar-icon" aria-hidden="true">
          {(on && it.selectedIcon) || it.icon}
        </span>
      </CountBadge>
      <span className="sui-surfaces-bar-label">{it.label}</span>
    </span>
  );
  const said = (it: TabBarItem) => (it.badge ? <span className="sui-surfaces-hidden">, {badgeLabel(it.badge, it)}</span> : null);

  const fixed: CSSProperties | undefined = position === "fixed" ? { position: "fixed", insetInline: 0, bottom: 0, zIndex: 20, marginBottom: "env(safe-area-inset-bottom, 0px)" } : undefined;
  return (
    <nav ref={setBar} aria-label={label} className={cx("sui-surfaces-bar", className)} style={fixed} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={onKey} onDragStart={(e) => e.preventDefault()}>
      <div ref={pool} className="sui-surfaces-bar-pool" style={at < 0 ? { visibility: "hidden" } : undefined} aria-hidden="true" />
      <ul className="sui-surfaces-bar-list">
        {cells.map((it, i) => {
          const on = i === at;
          const shared = {
            className: "sui-surfaces-bar-item",
            // While the selection flows, the color comes from the layer it uncovers.
            "data-selected": on && !flows ? "" : undefined,
            onClickCapture: (e: MouseEvent) => {
              if (!quiet.current) return;
              e.preventDefault();
              e.stopPropagation();
            },
          };
          if (it.value === MORE) {
            const waiting = rest.reduce((n, r) => n + (typeof r.badge === "number" ? r.badge : 0), 0), badge = waiting || rest.some((r) => r.badge) || undefined;
            const more = { ...it, badge } as TabBarItem;
            return (
              <li key={MORE} className="sui-surfaces-bar-cell">
                <Menu
                  side="top"
                  align="end"
                  trigger={
                    <button type="button" {...shared} aria-current={on ? "true" : undefined}>
                      {face(more, on && !flows, i)}
                      {said(more)}
                    </button>
                  }
                >
                  {rest.map((r) => (
                    <MenuItem key={r.value} icon={r.icon} onClick={() => choose(r.value)} aria-current={r.value === current ? "page" : undefined} render={r.href ? <a href={r.href} /> : undefined}>
                      {r.label}
                      {said(r)}
                    </MenuItem>
                  ))}
                </Menu>
              </li>
            );
          }
          const inside = (
            <>
              {face(it, on && !flows, i)}
              {said(it)}
            </>
          );
          return (
            <li key={it.value} className="sui-surfaces-bar-cell">
              {it.href ? (
                <a href={it.href} {...shared} aria-current={on ? "page" : undefined} onClick={(e) => !(e.metaKey || e.ctrlKey || e.shiftKey) && choose(it.value)}>
                  {inside}
                </a>
              ) : (
                <button type="button" {...shared} aria-current={on ? "page" : undefined} onClick={() => choose(it.value)}>
                  {inside}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {flows && (
        <div ref={ink} className="sui-surfaces-bar-ink" aria-hidden="true">
          {cells.map((it) => (
            <span key={it.value} className="sui-surfaces-bar-cell">
              {face(it, true)}
            </span>
          ))}
        </div>
      )}
    </nav>
  );
}
