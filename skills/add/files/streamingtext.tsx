"use client";

import { type HTMLAttributes, useEffect, useRef } from "react";
import { cx } from "./lib";
import { toMs } from "./motion";
import { announce } from "./swap";

export interface StreamingTextProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Everything written so far. */
  text: string;
  /** True while more is coming: the cursor shows and the region is busy. */
  streaming?: boolean;
  /** Names the region, e.g. "Output". */
  label?: string;
  /** Read once, politely, when streaming ends. Default "Output complete". Empty for silence. */
  doneMessage?: string;
}

/**
 * Text that grows as it is written, with a blinking cursor at its end while more is coming. It is deliberately not a
 * live region, so a screen reader is never handed a stream of words: the region is busy while streaming, and one polite
 * message says when it is complete.
 */
export function StreamingText({ text, streaming = false, label, doneMessage = "Output complete", className, ...props }: StreamingTextProps) {
  const cursor = useRef<HTMLSpanElement>(null);
  const was = useRef(streaming);

  useEffect(() => {
    if (was.current && !streaming && doneMessage) announce(doneMessage);
    was.current = streaming;
  }, [streaming, doneMessage]);

  useEffect(() => {
    const el = cursor.current;
    if (!streaming || !el || typeof el.animate !== "function") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let a: Animation | null = null;
    const start = () => {
      a?.cancel();
      a = null;
      if (reduce.matches) return;
      const duration = toMs(getComputedStyle(el).getPropertyValue("--sui-streamingtext-blink"), 1060);
      a = el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }], { duration, iterations: Infinity });
    };
    start();
    reduce.addEventListener("change", start);
    return () => {
      reduce.removeEventListener("change", start);
      a?.cancel();
    };
  }, [streaming]);

  return (
    <div className={cx("sui-streamingtext", className)} role={label ? "region" : undefined} aria-label={label} aria-busy={streaming || undefined} {...props}>
      {text}
      {streaming && <span ref={cursor} className="sui-streamingtext-cursor" aria-hidden="true" />}
    </div>
  );
}
