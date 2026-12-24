"use client";

import { Meter as BaseMeter } from "@base-ui/react/meter";
import { Progress as BaseProgress } from "@base-ui/react/progress";
import type { ReactNode } from "react";
import { cx } from "./lib";

export interface MeterProps {
  /** For a task: null while its length is unknown. */
  value: number | null;
  min?: number;
  max?: number;
  label: ReactNode;
  /** The value as text. Default: the percentage. */
  format?: (value: number, max: number) => string;
  /** The fill turns warning at or above this value. */
  warnAt?: number;
  /** The fill turns danger at or above this value. */
  dangerAt?: number;
  /** "meter" for a level (storage, quota); "progress" for a task. Default "meter". */
  kind?: "meter" | "progress";
  className?: string;
}

/** How full something is, or how far a task has run. Severity colors the fill and is spelled out for screen readers. */
export function Meter({ value, min = 0, max = 100, label, format, warnAt, dangerAt, kind = "meter", className }: MeterProps) {
  const v = value ?? min;
  const tone = dangerAt !== undefined && v >= dangerAt ? "danger" : warnAt !== undefined && v >= warnAt ? "warning" : "accent";
  const pct = Math.round(((v - min) / (max - min || 1)) * 100);
  const text = value === null ? "" : format ? format(v, max) : `${pct}%`;
  const valueText = value === null ? "In progress" : `${text}${tone === "danger" ? ", critical" : tone === "warning" ? ", high" : ""}`;
  // The Label parts wire aria-labelledby, so the meter or progress bar is named by its visible label.
  const header = (Label: typeof BaseMeter.Label | typeof BaseProgress.Label) => (
    <div className="sui-meter-header">
      <Label className="sui-meter-label">{label}</Label>
      <span className="sui-meter-value" aria-hidden="true"><bdi>{text}</bdi></span>
    </div>
  );
  if (kind === "progress")
    return (
      <BaseProgress.Root value={value} min={min} max={max} getAriaValueText={() => valueText} className={cx("sui-meter", className)} data-tone={tone}>
        {header(BaseProgress.Label)}
        <BaseProgress.Track className="sui-meter-track">
          <BaseProgress.Indicator className="sui-meter-indicator" />
        </BaseProgress.Track>
      </BaseProgress.Root>
    );
  return (
    <BaseMeter.Root value={v} min={min} max={max} getAriaValueText={() => valueText} className={cx("sui-meter", className)} data-tone={tone}>
      {header(BaseMeter.Label)}
      <BaseMeter.Track className="sui-meter-track">
        <BaseMeter.Indicator className="sui-meter-indicator" />
      </BaseMeter.Track>
    </BaseMeter.Root>
  );
}
