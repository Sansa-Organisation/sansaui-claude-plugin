"use client";

import { type ButtonHTMLAttributes, forwardRef, useEffect, useLayoutEffect, useState } from "react";
import { cx } from "./lib";
import { useSansa } from "./provider";
import { ExternalIcon as External, unturned } from "./icon-set";

/* What the agent pieces share: one quiet button, a clock that only runs while it is needed, and a few icons. */

/** For sections installed before class names were written out in full, which still import it. */
export const part = (part: string) => `sui-agentparts-${part}`;

export interface ActProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Lit, for toggles that are on. Pass aria-pressed too when it is a toggle. */
  on?: boolean;
}

/** The quiet button of the agent pieces: an icon with an aria-label, or an icon and a word. */
export const Act = forwardRef<HTMLButtonElement, ActProps>(function Act({ on, className, ...props }, ref) {
  return <button ref={ref} type="button" className={cx("sui-agentparts-act", className)} data-selected={on ? "" : undefined} {...props} />;
});

/** The time now, in milliseconds since 1970, ticking only while `running`. */
export function useNow(running: boolean, everyMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [running, everyMs]);
  return now;
}


/** Lengths the influence sets, read as numbers from an element's computed style, again when the influence changes. */
export function useLengths<K extends string>(el: Element | null, fallback: Record<K, number>): Record<K, number> {
  const { influence, platform } = useSansa();
  const [found, setFound] = useState(fallback);
  useLayoutEffect(() => {
    if (!el) return;
    const cs = getComputedStyle(el);
    const next = { ...fallback };
    for (const k of Object.keys(fallback) as K[]) {
      const v = Number.parseFloat(cs.getPropertyValue(`--sui-agentparts-${k}`));
      if (Number.isFinite(v)) next[k] = v;
    }
    setFound(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the fallback is a constant at every call
  }, [el, influence, platform]);
  return found;
}

/** Icons for copies of components from before icon-set.tsx, which still import them from here. New code imports from icon-set.tsx. */
export { CaptionsIcon, DragIcon as GripIcon, HandIcon, MicIcon, MicOffIcon, PauseIcon, EditIcon as PencilIcon, PushpinIcon as PinIcon, PlayIcon, PlusIcon as PlusSmallIcon, ArrowUpIcon as SendIcon, StopIcon, TrashIcon, WarningIcon as WarnIcon } from "./icon-set";
// Drawn the same way in right-to-left pages, as they were: those components turn them where it is needed.
export const ExternalIcon = /* @__PURE__ */ unturned(External);
