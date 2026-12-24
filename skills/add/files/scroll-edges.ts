"use client";

import { type RefObject, useEffect, useState } from "react";

export interface ScrollEdges {
  left: boolean;
  right: boolean;
  top: boolean;
  bottom: boolean;
}

const NONE: ScrollEdges = { left: false, right: false, top: false, bottom: false };

/**
 * Which edges of a scroll area have more behind them, so a fade can say so. The sides are the screen's, in either
 * reading direction. Pass ready when the area isn't there from the start.
 */
export function useScrollEdges(ref: RefObject<HTMLElement | null>, ready = true): ScrollEdges {
  const [edges, setEdges] = useState(NONE);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const read = () => {
      const x = el.scrollWidth - el.clientWidth, y = el.scrollHeight - el.clientHeight;
      // From right to left, scrollLeft runs from 0 down to -x.
      const left = getComputedStyle(el).direction === "rtl" ? x + el.scrollLeft : el.scrollLeft;
      const next: ScrollEdges = { left: left > 1, right: x - left > 1, top: el.scrollTop > 1, bottom: y - el.scrollTop > 1 };
      setEdges((old) => (old.left === next.left && old.right === next.right && old.top === next.top && old.bottom === next.bottom ? old : next));
    };
    const observer = new ResizeObserver(read);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);
    el.addEventListener("scroll", read, { passive: true });
    read();
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", read);
    };
  }, [ref, ready]);
  return edges;
}
