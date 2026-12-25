"use client";

import { useLayoutEffect, useRef } from "react";
import { readMotion } from "./motion";
import { useReducedMotion } from "./swap";

/**
 * Lets the children marked `data-move="<key>"` glide to their new place, and to a new width, after a change. Each one
 * starts from where it is on screen now, so a second change midway stays smooth. Still under reduced motion.
 */
export function useMoves(root: HTMLElement | null, order: unknown) {
  const still = useReducedMotion();
  const places = useRef(new Map<string, { x: number; y: number; w: number }>());
  useLayoutEffect(() => {
    if (!root) return;
    const next = new Map<string, { x: number; y: number; w: number }>();
    const { duration, easing } = readMotion(root, "--sui-blockservice-move-motion");
    const all = [...root.querySelectorAll<HTMLElement>("[data-move]")];
    // Read everything first and write after, so moving many costs one layout.
    const from = all.map((el) => {
      const was = places.current.get(el.dataset.move!);
      const running = el.getAnimations?.().filter((a) => a.id === "sui-move") ?? [];
      if (!was || !running.length) return was;
      const cs = getComputedStyle(el);
      const [mx = 0, my = 0] = cs.translate.split(" ").map((n) => Number.parseFloat(n) || 0);
      const now = { x: was.x + mx, y: was.y + my, w: el.offsetWidth };
      for (const a of running) a.cancel();
      return now;
    });
    const to = all.map((el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth }));
    all.forEach((el, i) => {
      const was = from[i], at = to[i]!;
      next.set(el.dataset.move!, at);
      if (!was || still || (was.x === at.x && was.y === at.y && was.w === at.w) || !el.animate) return;
      const wide = was.w !== at.w;
      const a = el.animate(
        [
          { translate: `${was.x - at.x}px ${was.y - at.y}px`, ...(wide ? { width: `${was.w}px` } : {}) },
          { translate: "0px 0px", ...(wide ? { width: `${at.w}px` } : {}) },
        ],
        { duration, easing },
      );
      a.id = "sui-move";
    });
    places.current = next;
  }, [root, order, still]);
}
