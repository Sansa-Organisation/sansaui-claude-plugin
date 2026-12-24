"use client";

import { type CSSProperties, type ReactNode, useId, useLayoutEffect, useRef, useState } from "react";
import { cx } from "./lib";

/** Reads a motion parameter ("240ms cubic-bezier(…)", "0.3s ease", a spring's "512ms linear(…)") for the Web Animations API. */
export function readMotion(el: Element, variable: string): { duration: number; easing: string } {
  const raw = getComputedStyle(el).getPropertyValue(variable).trim();
  const m = /^(-?[\d.]+)(ms|s)\s*(.*)$/.exec(raw);
  if (!m) return { duration: 0, easing: "linear" };
  return { duration: Number(m[1]) * (m[2] === "s" ? 1000 : 1), easing: m[3]?.trim() || "ease" };
}

export const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface ExpandableTextProps {
  children: ReactNode;
  /** Lines shown while collapsed. Default 3. */
  lines?: number;
  moreLabel?: string;
  lessLabel?: string;
  defaultExpanded?: boolean;
  className?: string;
}

/**
 * Text clamped to a few lines with a "Show more" link. The link renders only when the text is actually cut, measured
 * after layout and whenever the width changes. The whole text stays in the DOM, so screen readers read all of it.
 */
export function ExpandableText({ children, lines = 3, moreLabel = "Show more", lessLabel = "Show less", defaultExpanded = false, className }: ExpandableTextProps) {
  const id = useId();
  const text = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [clamped, setClamped] = useState(false);
  const from = useRef<number | null>(null);

  // The text is cut when its content is taller than the clamped box, in either state.
  useLayoutEffect(() => {
    const el = text.current;
    if (!el) return;
    const measure = () => {
      const lh = Number.parseFloat(getComputedStyle(el).lineHeight);
      setClamped(el.scrollHeight > (Number.isFinite(lh) ? lh * lines : el.clientHeight) + 1);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [expanded, lines, children]);

  // Animate the height between the two layouts, from the height recorded just before the toggle.
  useLayoutEffect(() => {
    const el = text.current;
    const start = from.current;
    from.current = null;
    if (!el || start === null || prefersReducedMotion()) return;
    const end = el.getBoundingClientRect().height;
    const { duration, easing } = readMotion(el, "--sui-expandabletext-motion");
    if (duration <= 0 || Math.abs(end - start) < 1) return;
    // While closing, keep the full text visible until the box reaches its clamped height.
    if (!expanded) el.dataset.expanded = "";
    const anim = el.animate([{ height: `${start}px` }, { height: `${end}px` }], { duration, easing });
    const done = () => {
      if (!expanded) delete el.dataset.expanded;
    };
    anim.onfinish = done;
    anim.oncancel = done;
    return () => anim.cancel();
  }, [expanded]);

  const toggle = () => {
    from.current = text.current?.getBoundingClientRect().height ?? null;
    setExpanded((x) => !x);
  };

  return (
    <div className={cx("sui-expandabletext", className)} data-expanded={expanded ? "" : undefined}>
      <div ref={text} id={id} className="sui-expandabletext-text" data-expanded={expanded ? "" : undefined} style={{ "--_lines": lines } as CSSProperties}>
        {children}
      </div>
      {clamped && (
        <button type="button" className="sui-expandabletext-toggle" aria-expanded={expanded} aria-controls={id} onClick={toggle}>
          {expanded ? lessLabel : moreLabel}
        </button>
      )}
    </div>
  );
}
