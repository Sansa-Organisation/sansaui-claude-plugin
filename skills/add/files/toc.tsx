"use client";

import { type CSSProperties, type MouseEvent, type ReactNode, type RefObject, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { cx } from "./lib";
import { useReducedMotion } from "./reduced-motion";

export interface TocItem {
  /** The id of a heading on the page. */
  id: string;
  label: ReactNode;
  /** 1 for sections, 2 and 3 for subsections. Default 1. */
  level?: 1 | 2 | 3;
}

export interface TableOfContentsProps {
  items: TocItem[];
  /** Default "On this page". */
  title?: ReactNode;
  /** The scrolling element when it is not the page. */
  scrollRoot?: RefObject<HTMLElement | null>;
  /** Pixels from the top of the scroller where a heading counts as reached. Default 80. */
  offset?: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * The headings of a long page, marking the section in view (aria-current="location"). A rail fills up to the current
 * section as reading progress. Links scroll smoothly, or at once under reduced motion, and move focus to the heading.
 */
export function TableOfContents({ items, title = "On this page", scrollRoot, offset = 80, className, style: rootStyle }: TableOfContentsProps) {
  const titleId = useId();
  const list = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState<string | null>(null);
  const [marks, setMarks] = useState<{ fill: number; top: number; h: number } | null>(null);
  const still = useReducedMotion();

  const compute = useCallback(() => {
    const root = scrollRoot?.current ?? null;
    const top = root ? root.getBoundingClientRect().top : 0;
    let current: string | null = null;
    for (const item of items) {
      const el = document.getElementById(item.id);
      if (el && el.getBoundingClientRect().top - top <= offset) current = item.id;
    }
    // At the very end of the scroller the last sections may never reach the line; the last one counts.
    const sc = root ?? document.scrollingElement;
    if (sc && sc.scrollHeight - sc.scrollTop - sc.clientHeight < 2 && items.length) current = items[items.length - 1]!.id;
    // Before the first heading reaches the line, the first section is the one being read.
    setActive(current ?? items[0]?.id ?? null);
  }, [items, offset, scrollRoot]);

  // The observer tells when a heading crosses the line because the page's content moved. It says nothing of a jump that
  // carries every heading past in one go, as from the end back to the top, so scrolling looks too, once a frame.
  useEffect(() => {
    const root = scrollRoot?.current ?? null;
    const headings = items.map((i) => document.getElementById(i.id)).filter((x): x is HTMLElement => x !== null);
    const io = new IntersectionObserver(compute, { root, rootMargin: `-${offset}px 0px 0px 0px`, threshold: [0, 1] });
    for (const h of headings) io.observe(h);
    const target: HTMLElement | Window = root ?? window;
    let frame = 0;
    const onScroll = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        compute();
      });
    };
    target.addEventListener("scroll", onScroll, { passive: true });
    compute();
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      target.removeEventListener("scroll", onScroll);
    };
  }, [items, offset, scrollRoot, compute]);

  // Place the marker and the fill on the current link.
  useLayoutEffect(() => {
    const ul = list.current;
    const link = active ? ul?.querySelector<HTMLElement>(`[data-toc-id="${CSS.escape(active)}"]`) : null;
    if (!ul || !link) return setMarks(null);
    const measure = () => setMarks({ fill: link.offsetTop + link.offsetHeight, top: link.offsetTop, h: link.offsetHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(ul);
    return () => ro.disconnect();
  }, [active]);

  const go = (id: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    const el = document.getElementById(id);
    if (!el || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
    history.replaceState(null, "", `#${id}`);
    // Keyboard and screen reader users continue reading from the heading.
    if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
    el.focus({ preventScroll: true });
  };

  const style = {
    "--_fill": `${marks?.fill ?? 0}px`,
    "--_ink-top": `${marks?.top ?? 0}px`,
    "--_ink-h": `${marks?.h ?? 0}px`,
    "--_ink-on": marks ? 1 : 0,
    ...(still ? { "--sui-toc-motion": "0ms" } : null),
  } as CSSProperties;

  return (
    <nav className={cx("sui-toc", className)} style={rootStyle} aria-labelledby={titleId}>
      <p className="sui-toc-title" id={titleId}>
        {title}
      </p>
      <ul className="sui-toc-list" ref={list} style={style}>
        <li className="sui-toc-fill" aria-hidden="true" />
        <li className="sui-toc-ink" aria-hidden="true" />
        {items.map((item) => (
          <li key={item.id} className="sui-toc-item">
            <a
              className="sui-toc-link"
              href={`#${item.id}`}
              data-toc-id={item.id}
              data-active={active === item.id ? "" : undefined}
              aria-current={active === item.id ? "location" : undefined}
              style={{ "--_level": (item.level ?? 1) - 1 } as CSSProperties}
              onClick={go(item.id)}
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
