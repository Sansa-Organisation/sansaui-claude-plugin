"use client";

import { Slider as BaseSlider } from "@base-ui/react/slider";
import { type FocusEvent, useMemo, useState } from "react";
import { cx } from "./lib";

export interface HistogramSliderProps {
  /** The values whose spread the bars show, e.g. every listing's price. */
  data: number[];
  /** Number of bars. Default 24. */
  bins?: number;
  min: number;
  max: number;
  step?: number;
  value?: [number, number];
  defaultValue?: [number, number];
  onValueChange?: (value: [number, number]) => void;
  /** Called once a drag or key press ends, for filtering only when the range settles. */
  onValueCommitted?: (value: [number, number]) => void;
  /** How the ends are printed and read, e.g. (n) => `$${n}`. */
  format?: (n: number) => string;
  /** What the range filters, e.g. "Price". The thumbs are read as "Minimum price" and "Maximum price". */
  "aria-label": string;
  disabled?: boolean;
  className?: string;
}

/** Counts how many values fall in each of `bins` equal buckets from min to max. */
export function bucket(data: number[], bins: number, min: number, max: number): number[] {
  const out = new Array<number>(bins).fill(0);
  const span = max - min || 1;
  for (const d of data) {
    if (d < min || d > max) continue;
    out[Math.min(bins - 1, Math.floor(((d - min) / span) * bins))]!++;
  }
  return out;
}

/**
 * A two-thumb range slider over a bar chart of the data's spread. Bars inside the range take the slider's fill color,
 * bars outside are muted; both follow the influence. The bars are hidden from screen readers; the thumbs say the range.
 */
export function HistogramSlider({
  data,
  bins = 24,
  min,
  max,
  step = 1,
  value,
  defaultValue,
  onValueChange,
  onValueCommitted,
  format = String,
  "aria-label": label,
  disabled,
  className,
}: HistogramSliderProps) {
  const [inner, setInner] = useState<[number, number]>(defaultValue ?? [min, max]);
  const [focused, setFocused] = useState<number | null>(null);
  const range = value ?? inner;
  const counts = useMemo(() => bucket(data, bins, min, max), [data, bins, min, max]);
  const peak = Math.max(1, ...counts);
  const width = (max - min) / bins;
  const lower = label.charAt(0).toLowerCase() + label.slice(1);
  const onFocus = (i: number) => (e: FocusEvent<HTMLElement>) => setFocused((e.target as HTMLElement).matches(":focus-visible") ? i : null);

  return (
    <div className={cx("sui-histogramslider", className)} data-disabled={disabled ? "" : undefined}>
      <div className="sui-histogramslider-chart" aria-hidden="true">
        {counts.map((c, i) => {
          const from = min + i * width;
          // A bar counts as inside when its middle is inside the range.
          const mid = from + width / 2;
          const inside = mid >= range[0] && mid <= range[1];
          return (
            <span
              key={i}
              className="sui-histogramslider-bar"
              data-selected={inside ? "" : undefined}
              style={c === 0 ? { height: 0, minHeight: 0 } : { height: `${(c / peak) * 100}%` }}
            />
          );
        })}
      </div>
      <BaseSlider.Root
        className="sui-slider"
        value={range}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        minStepsBetweenValues={1}
        onValueChange={(v) => {
          const next = v as [number, number];
          if (value === undefined) setInner(next);
          onValueChange?.(next);
        }}
        onValueCommitted={(v) => onValueCommitted?.(v as [number, number])}
      >
        <BaseSlider.Control className="sui-slider-control">
          <BaseSlider.Track className="sui-slider-track">
            <BaseSlider.Indicator className="sui-slider-indicator" />
            {[0, 1].map((i) => (
              <BaseSlider.Thumb
                key={i}
                index={i}
                className="sui-slider-thumb sui-histogramslider-thumb"
                aria-label={`${i === 0 ? "Minimum" : "Maximum"} ${lower}`}
                getAriaValueText={(_formatted, v) => format(v)}
                data-highlighted={focused === i ? "" : undefined}
                onFocus={onFocus(i)}
                onBlur={() => setFocused(null)}
              />
            ))}
          </BaseSlider.Track>
        </BaseSlider.Control>
      </BaseSlider.Root>
      <div className="sui-histogramslider-values" aria-hidden="true">
        <span className="sui-histogramslider-value">{format(range[0])}</span>
        <span className="sui-histogramslider-value">{format(range[1])}</span>
      </div>
    </div>
  );
}
