"use client";

import { type CSSProperties, Fragment, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { cx } from "./lib";
import { usePageClock } from "./page-clock";

export interface CountdownProps {
  /** The target time. */
  to: Date | number;
  /** What is being counted down to. */
  title?: ReactNode;
  /** Shown when time is up. Default "Ended". */
  endLabel?: ReactNode;
  onEnd?: () => void;
  /** Show a days unit. Default: when the target is a day or more away at first render. */
  showDays?: boolean;
  /** Unit names, for other languages. */
  units?: { days: string; hours: string; minutes: string; seconds: string };
  className?: string;
}

const hidden: CSSProperties = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap", margin: 0 };
const english = { days: "Days", hours: "Hours", minutes: "Minutes", seconds: "Seconds" };

function split(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60, total: s };
}

/** "2 days, 4 hours and 12 minutes left", to the minute; seconds only in the last minute. */
function spoken(t: ReturnType<typeof split>) {
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  if (t.total < 60) return `${plural(t.seconds, "second")} left`;
  const parts = [t.days && plural(t.days, "day"), t.hours && plural(t.hours, "hour"), t.minutes && plural(t.minutes, "minute")].filter(Boolean) as string[];
  return `${parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0]} left`;
}

/**
 * Days, hours, minutes and seconds to a target time, ticking each second. The digits are hidden from screen readers;
 * a polite live region speaks the time left at most once a minute, and once more when it ends.
 */
export function Countdown({ to, title, endLabel = "Ended", onEnd, showDays, units = english, className }: CountdownProps) {
  const target = typeof to === "number" ? to : to.getTime();
  const titleId = useId();
  const { now, mark, move } = usePageClock();
  const [announced, setAnnounced] = useState("");
  const lastSpoken = useRef(0);
  const ended = useRef(false);
  const t = split(target - now);
  const days = showDays ?? split(target - now).days > 0;

  useEffect(() => {
    ended.current = false;
    lastSpoken.current = 0;
    // Tick on the second boundary so every unit changes together.
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const n = Date.now();
      move();
      const r = (target - n) % 1000;
      if (n < target) timer = setTimeout(tick, (r === 0 ? 1000 : r) + 5);
    };
    tick();
    return () => clearTimeout(timer);
  }, [target, move]);

  useEffect(() => {
    if (t.total === 0) {
      if (!ended.current) {
        ended.current = true;
        setAnnounced(typeof endLabel === "string" ? endLabel : "Time is up");
        onEnd?.();
      }
      return;
    }
    // At most one announcement a minute; the first one waits a minute, since the reader can read the timer itself.
    const n = Date.now();
    if (lastSpoken.current === 0) lastSpoken.current = n;
    else if (n - lastSpoken.current >= 60_000) {
      lastSpoken.current = n;
      setAnnounced(spoken(t));
    }
  }, [t.total]);

  const list: [number, string][] = [...(days ? ([[t.days, units.days]] as [number, string][]) : []), [t.hours, units.hours], [t.minutes, units.minutes], [t.seconds, units.seconds]];
  return (
    <div {...mark} className={cx("sui-countdown", className)} role="group" aria-labelledby={title != null ? titleId : undefined}>
      {title != null && (
        <p className="sui-countdown-title" id={titleId}>
          {title}
        </p>
      )}
      {t.total === 0 ? (
        <div className="sui-countdown-done">{endLabel}</div>
      ) : (
        <>
          <div className="sui-countdown-units" aria-hidden="true">
            {list.map(([n, label], i) => (
              <Fragment key={label}>
                {i > 0 && <span className="sui-countdown-separator">:</span>}
                <span className="sui-countdown-unit">
                  <span className="sui-countdown-value">{String(n).padStart(2, "0")}</span>
                  <span className="sui-countdown-unit-label">{label}</span>
                </span>
              </Fragment>
            ))}
          </div>
          {/* Read on demand; not live, so it never speaks every second. */}
          <span style={hidden}>{spoken(t)}</span>
        </>
      )}
      <span style={hidden} aria-live="polite" aria-atomic="true">
        {announced}
      </span>
    </div>
  );
}
