"use client";

import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { cx } from "./lib";
import { usePageClock } from "./page-clock";
import { useLocale } from "./provider";

export type TimelineTone = "accent" | "success" | "warning" | "danger" | "neutral";

export interface TimelineItem {
  title: ReactNode;
  /** When it happened. A Date is shown in the reader's locale; a string is shown as given (then also set dateTime). */
  time: Date | string;
  /** Machine-readable time for the <time> element when `time` is a display string, e.g. "2026-12-21T09:30". */
  dateTime?: string;
  body?: ReactNode;
  /** An icon turns the dot into a badge. */
  icon?: ReactNode;
  tone?: TimelineTone;
  /** Stable key; defaults to the index. */
  id?: string;
}

export interface TimelineProps extends Omit<HTMLAttributes<HTMLOListElement>, "children"> {
  items: TimelineItem[];
  density?: "detailed" | "compact";
  /** "lg" is for reading pages, such as the steps of a service beside 16 to 18px text. The default is sized for apps. */
  size?: "md" | "lg";
  /** Formats Date times. Default: short date and time in the reader's locale. */
  formatTime?: (date: Date) => string;
}

/** Each tone's color, and the icon's color on a badge filled with it. Neutral never fills a badge: that is how a step still to come looks. */
const tone: Record<TimelineTone, [string, string?] | undefined> = {
  accent: undefined,
  success: ["var(--sui-success)", "var(--sui-success-fg)"],
  warning: ["var(--sui-warning)", "var(--sui-warning-fg)"],
  danger: ["var(--sui-danger)", "var(--sui-danger-fg)"],
  neutral: ["var(--sui-timeline-neutral)"],
};

const timeIn = (locale: string, timeZone: string) => (d: Date) => d.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short", timeZone });

/** Events in time order down a line. */
export function Timeline({ items, density = "detailed", size = "md", formatTime: ownTime, className, ...props }: TimelineProps) {
  const locale = useLocale();
  const { zone, mark } = usePageClock();
  const formatTime = ownTime ?? timeIn(locale, zone);
  return (
    <ol {...mark} className={cx("sui-timeline", className)} data-density={density} data-size={size} {...props}>
      {items.map((item, i) => {
        const t = item.tone ? tone[item.tone] : undefined;
        const style = { ...(item.icon ? { "--_m": "var(--_b)" } : {}), ...(t ? { "--_t": t[0] } : {}), ...(t?.[1] ? { "--_tb": t[0], "--_tf": t[1] } : {}) } as CSSProperties;
        const iso = item.time instanceof Date ? item.time.toISOString() : (item.dateTime ?? item.time);
        return (
          <li key={item.id ?? i} className="sui-timeline-item" style={style}>
            {item.icon ? (
              <span className="sui-timeline-badge" aria-hidden="true">
                {item.icon}
              </span>
            ) : (
              <span className="sui-timeline-marker" aria-hidden="true" />
            )}
            <div className="sui-timeline-content">
              <div className="sui-timeline-head">
                <p className="sui-timeline-title">{item.title}</p>
                <time className="sui-timeline-time" dateTime={iso}>
                  <bdi>{item.time instanceof Date ? formatTime(item.time) : item.time}</bdi>
                </time>
              </div>
              {item.body != null && <div className="sui-timeline-body">{item.body}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
