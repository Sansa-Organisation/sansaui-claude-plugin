"use client";

import { Meter as BaseMeter } from "@base-ui/react/meter";
import { type CSSProperties, type ReactNode, useId } from "react";
import { cx } from "./lib";
import { useDecimal } from "./provider";
import { WarningIcon } from "./icon-set";

export interface UsageMeterProps {
  title: ReactNode;
  /** The quota. */
  limit: number;
  /** One segment each, in the data colors, in this order. */
  items: { label: string; value: number }[];
  /** Such as "GB"; added after the formatted numbers. */
  unit?: string;
  format?: (value: number) => string;
  /** A fraction of the limit where the warning starts. Default 0.8. */
  warnAt?: number;
  /** Explains the tick on the bar, in the legend. Default "Warning at 80%", with your warnAt. */
  warnLabel?: ReactNode;
  /** The message past warnAt. Default: a sentence with the percentage. */
  warning?: ReactNode;
  /** The message past the limit. */
  overLimit?: ReactNode;
  className?: string;
}

/**
 * A quota card: used of a limit, split by category on the influence's own Meter bar. The legend lists every category
 * with its value, so color is never the only key. Past warnAt it warns in words; past the limit it turns danger.
 */
export function UsageMeter({ title, limit, items, unit, format: ownFormat, warnAt = 0.8, warnLabel, warning, overLimit, className }: UsageMeterProps) {
  const decimal = useDecimal();
  const format = ownFormat ?? decimal;
  const titleId = useId();
  const used = items.reduce((sum, i) => sum + i.value, 0);
  const ratio = limit > 0 ? used / limit : 0;
  const tone = ratio >= 1 ? "danger" : ratio >= warnAt ? "warning" : "ok";
  const pct = Math.round(ratio * 100);
  const tick = warnAt > 0 && warnAt < 1;
  const u = unit ? ` ${unit}` : "";
  const total = `${format(used)} of ${format(limit)}${u}`;
  const state = tone === "danger" ? ", over the limit" : tone === "warning" ? ", near the limit" : "";
  const message = tone === "danger" ? (overLimit ?? `You're over your limit by ${format(used - limit)}${u}.`) : tone === "warning" ? (warning ?? `You've used ${pct}% of your limit.`) : null;
  // Segments past the limit are cut off at the end of the bar.
  let left = 100;
  return (
    <section className={cx("sui-usagemeter", className)} data-tone={tone} aria-labelledby={titleId}>
      <div className="sui-usagemeter-header">
        <h3 className="sui-usagemeter-title" id={titleId}>
          {title}
        </h3>
        <span className="sui-usagemeter-total"><bdi>{total}</bdi></span>
      </div>
      <BaseMeter.Root
        className="sui-meter"
        value={Math.min(used, limit)}
        min={0}
        max={limit}
        aria-labelledby={titleId}
        getAriaValueText={() => `${total}, ${pct}%${state}`}
      >
        <BaseMeter.Track className="sui-meter-track sui-usagemeter-bar">
          {items.map((item, i) => {
            const w = Math.min(left, limit > 0 ? (item.value / limit) * 100 : 0);
            left -= w;
            return <span key={item.label} className="sui-usagemeter-segment" style={{ width: `${w}%`, "--_c": `var(--sui-data-${(i % 8) + 1})` } as CSSProperties} />;
          })}
          {tick && <span className="sui-usagemeter-marker" style={{ insetInlineStart: `${warnAt * 100}%` }} />}
        </BaseMeter.Track>
      </BaseMeter.Root>
      <ul className="sui-usagemeter-legend">
        {items.map((item, i) => (
          <li key={item.label} className="sui-usagemeter-legend-item" style={{ "--_c": `var(--sui-data-${(i % 8) + 1})` } as CSSProperties}>
            <span className="sui-usagemeter-swatch" aria-hidden="true" />
            <span className="sui-usagemeter-legend-label">{item.label}</span>
            <span className="sui-usagemeter-legend-value">
              <bdi>
                {format(item.value)}
                {u}
              </bdi>
            </span>
          </li>
        ))}
        {tick && (
          <li className="sui-usagemeter-legend-item">
            <span className="sui-usagemeter-marker-key" aria-hidden="true" />
            <span className="sui-usagemeter-legend-label">{warnLabel ?? `Warning at ${Math.round(warnAt * 100)}%`}</span>
          </li>
        )}
      </ul>
      {message != null && (
        <p className="sui-usagemeter-warning">
          <WarningIcon style={{ marginTop: 2 }} />
          <span>{message}</span>
        </p>
      )}
    </section>
  );
}
