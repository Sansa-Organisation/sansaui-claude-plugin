"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { cx } from "./lib";
import { Button, type ButtonProps } from "./button";
import { prefersReducedMotion, readMotion, readNumber } from "./motion";

export interface HoldConfirmProps extends Omit<ButtonProps, "variant" | "onClick" | "children" | "ref"> {
  /** The label, e.g. "Hold to delete". It is shown twice (under and over the fill); screen readers hear it once. */
  children: ReactNode;
  /** Runs once the fill completes. */
  onConfirm: () => void;
  /** How long to hold, in ms. Default: the influence's (--sui-holdconfirm-duration). */
  duration?: number;
  tone?: "danger" | "accent";
  variant?: "secondary" | "ghost";
  /** The description read with the button. */
  hint?: string;
  /** Words read as it fills: the quarters, the end, and an early release. */
  messages?: { progress?: (percent: number) => string; confirmed?: string; cancelled?: string };
}

const clip = (progress: number, rtl: boolean) => {
  const rest = `${(1 - Math.min(1, Math.max(0, progress))) * 100}%`;
  return rtl ? `inset(0 0 0 ${rest})` : `inset(0 ${rest} 0 0)`;
};

/**
 * A button whose action runs only once it has been held until full: pointer, touch, or Space or Enter held down.
 * Releasing early cancels and the fill drains back. Progress is read out at each quarter.
 */
export function HoldConfirm({
  children,
  onConfirm,
  duration,
  tone = "danger",
  variant = "secondary",
  hint = "Press and hold to confirm",
  messages,
  disabled,
  className,
  onPointerDown,
  onPointerUp,
  onPointerMove,
  onPointerCancel,
  onKeyDown,
  onKeyUp,
  onBlur,
  ...props
}: HoldConfirmProps) {
  const hintId = useId();
  const root = useRef<HTMLButtonElement>(null);
  const track = useRef<HTMLSpanElement>(null);
  const anim = useRef<Animation | null>(null);
  const holding = useRef(false);
  const progress = useRef(0);
  const frame = useRef(0);
  const reset = useRef(0);
  const [done, setDone] = useState(false);
  const [said, setSaid] = useState("");
  const words = { progress: (n: number) => `${n}%`, confirmed: "Confirmed", cancelled: "Cancelled", ...messages };

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      clearTimeout(reset.current);
      anim.current?.cancel();
    },
    [],
  );

  const rtl = () => (root.current ? getComputedStyle(root.current).direction === "rtl" : false);

  const start = () => {
    const el = track.current;
    if (holding.current || done || disabled || !el || !root.current) return;
    holding.current = true;
    const total = duration ?? readNumber(root.current, "--sui-holdconfirm-duration", 1200);
    const from = progress.current;
    const remaining = Math.max(1, total * (1 - from));
    const reduce = prefersReducedMotion();
    anim.current?.cancel();
    const a = el.animate([{ clipPath: clip(from, rtl()) }, { clipPath: clip(1, rtl()) }], {
      duration: remaining,
      // A linear sweep is an honest progress bar; with reduced motion it jumps a quarter at a time instead of sliding.
      easing: reduce ? `steps(${Math.max(1, Math.round(4 * (1 - from)))}, end)` : "linear",
      fill: "forwards",
    });
    anim.current = a;
    let quarter = Math.floor(from * 4);
    const tick = () => {
      if (!holding.current || anim.current !== a) return;
      const t = Number(a.currentTime ?? 0);
      progress.current = Math.min(1, from + (1 - from) * (t / remaining));
      const q = Math.floor(progress.current * 4);
      if (q > quarter && q < 4) {
        quarter = q;
        setSaid(words.progress(q * 25));
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    a.onfinish = () => {
      if (anim.current !== a || !holding.current) return;
      holding.current = false;
      progress.current = 1;
      cancelAnimationFrame(frame.current);
      setDone(true);
      setSaid(words.confirmed);
      onConfirm();
      // Rest full for a moment, then empty again so it can be used once more.
      reset.current = window.setTimeout(() => {
        a.cancel();
        progress.current = 0;
        setDone(false);
      }, 900);
    };
  };

  const cancel = () => {
    if (!holding.current) return;
    holding.current = false;
    cancelAnimationFrame(frame.current);
    const el = track.current;
    const at = progress.current;
    anim.current?.cancel();
    anim.current = null;
    if (at < 1) setSaid(words.cancelled);
    if (!el || !root.current || at <= 0 || prefersReducedMotion()) {
      progress.current = 0;
      return;
    }
    const { duration: d, easing } = readMotion(root.current, "--sui-holdconfirm-release", { duration: 150, easing: "ease-in" });
    const a = el.animate([{ clipPath: clip(at, rtl()) }, { clipPath: clip(0, rtl()) }], { duration: d, easing });
    anim.current = a;
    // Holding again mid-drain picks up from where the drain has reached.
    const drain = () => {
      if (anim.current !== a || holding.current) return;
      const t = Number(a.currentTime ?? d);
      progress.current = Math.max(0, at * (1 - t / Math.max(1, d)));
      if (a.playState === "running") frame.current = requestAnimationFrame(drain);
      else progress.current = 0;
    };
    frame.current = requestAnimationFrame(drain);
  };

  const isKey = (e: { key: string }) => e.key === " " || e.key === "Enter";

  return (
    <>
      <Button
        ref={root}
        variant={variant}
        disabled={disabled}
        aria-describedby={hintId}
        className={cx("sui-holdconfirm", className)}
        data-tone={tone}
        onPointerDown={(e) => {
          onPointerDown?.(e);
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          start();
        }}
        onPointerMove={(e) => {
          onPointerMove?.(e);
          if (!holding.current) return;
          // With the pointer captured, leaving shows up as a move outside the button: that cancels, as a drag-off does.
          const r = e.currentTarget.getBoundingClientRect();
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) cancel();
        }}
        onPointerUp={(e) => {
          onPointerUp?.(e);
          cancel();
        }}
        onPointerCancel={(e) => {
          onPointerCancel?.(e);
          cancel();
        }}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (!isKey(e)) return;
          // Stops the button's own click: only a completed hold confirms.
          e.preventDefault();
          if (!e.repeat) start();
        }}
        onKeyUp={(e) => {
          onKeyUp?.(e);
          if (!isKey(e)) return;
          e.preventDefault();
          cancel();
        }}
        onBlur={(e) => {
          onBlur?.(e);
          cancel();
        }}
        // A click alone (a quick tap, or a screen reader's activate) never confirms; it repeats how to use it.
        onClick={(e) => {
          e.preventDefault();
          if (!holding.current && !done) setSaid(hint);
        }}
        {...props}
      >
        <span className="sui-holdconfirm-label">{children}</span>
        <span ref={track} className="sui-holdconfirm-track" data-checked={done || undefined} aria-hidden="true">
          <span className="sui-holdconfirm-label">{children}</span>
        </span>
      </Button>
      <span id={hintId} className="sui-holdconfirm-status">
        {hint}
      </span>
      <span className="sui-holdconfirm-status" role="status" aria-live="polite">
        {said}
      </span>
    </>
  );
}
