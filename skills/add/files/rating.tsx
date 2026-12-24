"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { type CSSProperties, type FocusEvent, useState } from "react";
import { cx } from "./lib";
import { starPath } from "./icon-set";

export interface RatingProps {
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  /** Number of stars. Default 5. */
  max?: number;
  /** Halves can be chosen; a read-only rating always shows halves. */
  allowHalf?: boolean;
  /** Choosing the current value again clears it to 0. */
  clearable?: boolean;
  /** Shows the rating as a picture, named with its value in words. */
  readOnly?: boolean;
  disabled?: boolean;
  /** Prints the value after the stars. */
  showValue?: boolean;
  /** What is rated, e.g. "Rate this recipe". Read-only, it names the picture before the value. */
  "aria-label"?: string;
  /** Spells out one step for screen readers. Default "3 stars", "3.5 stars", "1 star". */
  getItemLabel?: (value: number) => string;
  className?: string;
}

const defaultItemLabel = (n: number) => `${n} ${n === 1 ? "star" : "stars"}`;
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10));

function Star({ fill }: { fill: number }) {
  return (
    <svg className="sui-rating-star" viewBox="0 0 24 24" aria-hidden="true">
      <path className="sui-rating-empty" d={starPath} />
      <path className="sui-rating-fill" d={starPath} style={{ "--_f": `${fill * 100}%` } as CSSProperties} />
    </svg>
  );
}

/**
 * Stars from 0 to max, whole or in halves. Interactive, it is a radio group: one Tab stop, arrow keys move and choose,
 * each step named "3 stars". Read-only, it is one picture named "Rated 3.5 out of 5".
 */
export function Rating({
  value,
  defaultValue = 0,
  onValueChange,
  max = 5,
  allowHalf = false,
  clearable = false,
  readOnly = false,
  disabled = false,
  showValue = false,
  "aria-label": label,
  getItemLabel = defaultItemLabel,
  className,
}: RatingProps) {
  const [inner, setInner] = useState(defaultValue);
  const [hover, setHover] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const current = value ?? inner;
  const shown = hover ?? current;
  const stars = Array.from({ length: max }, (_, i) => i + 1);
  const fillOf = (star: number) => Math.max(0, Math.min(1, shown - (star - 1)));
  const printed = showValue ? <span className="sui-rating-value">{fmt(current)}</span> : null;

  if (readOnly) {
    // Halves are always shown when reading, so an average of 3.5 reads as three and a half stars.
    const rounded = Math.round(current * 2) / 2;
    // The name keeps the exact value (4.3), while the stars round to the nearest half.
    const name = `${label ? `${label}: ` : ""}Rated ${fmt(Math.round(current * 10) / 10)} out of ${max}`;
    return (
      <span className={cx("sui-rating", className)} data-readonly="" role="img" aria-label={name}>
        <span style={{ display: "inline-flex" }}>
          {stars.map((s) => (
            <span key={s} className="sui-rating-item">
              <Star fill={Math.max(0, Math.min(1, rounded - (s - 1)))} />
            </span>
          ))}
        </span>
        {printed && <span aria-hidden="true">{printed}</span>}
      </span>
    );
  }

  const set = (next: number) => {
    if (value === undefined) setInner(next);
    onValueChange?.(next);
  };
  const onFocus = (step: number) => (e: FocusEvent<HTMLElement>) => setFocused(e.currentTarget.matches(":focus-visible") ? step : null);
  const half = (s: number) => (allowHalf ? [s - 0.5, s] : [s]);

  return (
    <span className={cx("sui-rating", className)} data-disabled={disabled ? "" : undefined}>
      <RadioGroup
        aria-label={label}
        value={current ? String(current) : ""}
        onValueChange={(v) => set(Number(v))}
        disabled={disabled}
        style={{ display: "inline-flex" }}
        onPointerLeave={() => setHover(null)}
      >
        {stars.map((s) => (
          <span key={s} className="sui-rating-item" data-highlighted={focused !== null && Math.ceil(focused) === s ? "" : undefined}>
            <Star fill={fillOf(s)} />
            {half(s).map((step) => {
              const isHalf = step % 1 !== 0;
              return (
                <Radio.Root
                  key={step}
                  value={String(step)}
                  className="sui-rating-input"
                  aria-label={getItemLabel(step)}
                  style={{ insetInlineStart: allowHalf && !isHalf ? "50%" : 0, insetInlineEnd: allowHalf && isHalf ? "50%" : 0 }}
                  onPointerEnter={() => setHover(step)}
                  onFocus={onFocus(step)}
                  onBlur={() => setFocused(null)}
                  onClick={() => {
                    if (clearable && step === current) set(0);
                  }}
                />
              );
            })}
          </span>
        ))}
      </RadioGroup>
      {printed && (
        <span aria-live="polite" aria-atomic="true">
          {printed}
        </span>
      )}
    </span>
  );
}
