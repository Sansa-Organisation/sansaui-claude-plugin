"use client";

import { useCallback, useEffect, useRef } from "react";
import { readNumber } from "./motion";
import type { SpringSpec } from "./spring-model";

/** The influence's spring, read from the playful contract: springy in one, crisp in another. */
export const readSpring = (el: Element): SpringSpec => ({ stiffness: readNumber(el, "--sui-playful-stiffness", 420), damping: readNumber(el, "--sui-playful-damping", 0.8) });

/**
 * Runs `step` every frame for as long as it returns true, then rests. `wake` starts it again; calling it while it runs
 * does nothing. `step` gets the milliseconds since the last frame, 16 on the first, never more than 50.
 */
export function useLoop(step: (ms: number) => boolean) {
  const latest = useRef(step);
  latest.current = step;
  const raf = useRef(0);
  const last = useRef(0);
  const wake = useCallback(() => {
    if (raf.current) return;
    last.current = 0;
    const frame = (now: number) => {
      const ms = last.current ? Math.min(50, Math.max(1, now - last.current)) : 16;
      last.current = now;
      raf.current = latest.current(ms) ? requestAnimationFrame(frame) : 0;
    };
    raf.current = requestAnimationFrame(frame);
  }, []);
  const stop = useCallback(() => {
    cancelAnimationFrame(raf.current);
    raf.current = 0;
  }, []);
  useEffect(() => stop, [stop]);
  return { wake, stop };
}
