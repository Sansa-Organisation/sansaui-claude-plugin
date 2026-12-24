"use client";

import { type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, useRef, useState } from "react";
import { cx } from "./lib";
import { inlineDelta, isRtl, valueStep } from "./direction";
import { useReducedMotion } from "./reduced-motion";

export interface RulerSliderProps {
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  min: number;
  max: number;
  /** Default 1. */
  step?: number;
  /** A long, labelled tick every this many steps. Default 10. */
  majorEvery?: number;
  /** Printed after the value and read with it, e.g. "kg". */
  unit?: ReactNode;
  /** The unit as words for screen readers when `unit` is not plain text, e.g. "kilograms". */
  unitLabel?: string;
  format?: (n: number) => string;
  /** What the value is, e.g. "Weight". */
  "aria-label": string;
  disabled?: boolean;
  className?: string;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
/** Rounds to the step without float noise: 0.1 + 0.2 stays 0.3. */
const snap = (n: number, min: number, step: number) => {
  const decimals = (String(step).split(".")[1] ?? "").length;
  return Number((Math.round((n - min) / step) * step + min).toFixed(decimals));
};

/**
 * A number on a horizontal tape of ticks that slides under a fixed needle, with the value printed large above it.
 * One role="slider": arrows step, Page keys jump a long tick, Home and End go to the ends. Dragging moves the tape.
 */
export function RulerSlider({
  value,
  defaultValue,
  onValueChange,
  min,
  max,
  step = 1,
  majorEvery = 10,
  unit,
  unitLabel,
  format,
  "aria-label": label,
  disabled,
  className,
}: RulerSliderProps) {
  const [inner, setInner] = useState(defaultValue ?? min);
  const [dragging, setDragging] = useState(false);
  const still = useReducedMotion();
  const drag = useRef<{ x: number; from: number; gap: number; rtl: boolean } | null>(null);
  const current = clamp(value ?? inner, min, max);
  const show = format ?? ((n: number) => String(n));
  const spoken = unitLabel ?? (typeof unit === "string" ? unit : "");

  const set = (n: number) => {
    const next = clamp(snap(n, min, step), min, max);
    if (next === current) return;
    if (value === undefined) setInner(next);
    onValueChange?.(next);
  };

  const steps = Math.round((max - min) / step);
  const pos = (current - min) / step;
  const majors: number[] = [];
  for (let k = 0; k <= steps; k += majorEvery) majors.push(k);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const big = step * majorEvery;
    // Arrows follow the tape: in right-to-left pages the values grow to the left, so ArrowLeft adds.
    const by = valueStep(e.key, isRtl(e.currentTarget));
    if (by !== 0) {
      e.preventDefault();
      set(current + by * step);
      return;
    }
    const moves: Record<string, number> = {
      PageUp: current + big,
      PageDown: current - big,
      Home: min,
      End: max,
    };
    const next = moves[e.key];
    if (next === undefined) return;
    e.preventDefault();
    set(next);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button !== 0) return;
    const gap = parseFloat(getComputedStyle(e.currentTarget).getPropertyValue("--sui-ruler-tick-gap")) || 10;
    drag.current = { x: e.clientX, from: current, gap, rtl: isRtl(e.currentTarget) };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus({ preventScroll: true });
    setDragging(true);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    // The tape moves with the pointer, so the value moves the other way.
    set(d.from - (inlineDelta(e.clientX - d.x, d.rtl) / d.gap) * step);
  };
  const end = () => {
    drag.current = null;
    setDragging(false);
  };

  const flag = dragging ? "" : undefined;
  return (
    <div className={cx("sui-ruler", className)} data-disabled={disabled ? "" : undefined}>
      <div className="sui-ruler-readout" aria-hidden="true">
        <bdi className="sui-ruler-figure">
          <span className="sui-ruler-value">{show(current)}</span>
          {unit && <span className="sui-ruler-unit">{unit}</span>}
        </bdi>
      </div>
      <div
        className="sui-ruler-viewport"
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={current}
        aria-valuetext={`${show(current)}${spoken ? ` ${spoken}` : ""}`}
        aria-orientation="horizontal"
        aria-disabled={disabled || undefined}
        data-dragging={flag}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <div className="sui-ruler-track">
          <div className="sui-ruler-tape" data-dragging={flag} style={{ "--_span": steps, "--_pos": pos, "--_major": majorEvery, ...(still ? { transition: "none" } : null) } as CSSProperties}>
            {majors.map((k) => (
              <span key={k} className="sui-ruler-label" style={{ insetInlineStart: `calc(${k} * var(--sui-ruler-tick-gap))` }}>
                {show(snap(min + k * step, min, step))}
              </span>
            ))}
          </div>
        </div>
        <span className="sui-ruler-needle" />
      </div>
    </div>
  );
}
