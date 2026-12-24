"use client";

import { type CSSProperties, type HTMLAttributes, type ReactNode, useEffect, useRef } from "react";
import { cx } from "./lib";
import { readNumber, toMs } from "./motion";
import { useSansa } from "./provider";

export type StepState = "queued" | "running" | "waiting" | "done" | "failed" | "stopped";

/** The words for each status, as shown and as read. */
export const stepStateLabel: Record<StepState, string> = {
  queued: "Queued",
  running: "Running",
  waiting: "Waiting for approval",
  done: "Done",
  failed: "Failed",
  stopped: "Stopped",
};

export interface StepStatusProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  status: StepState;
  /** true shows the status in words beside the glyph; a node replaces the words. Default false: read, not shown. */
  label?: boolean | ReactNode;
}

const filled: CSSProperties = { opacity: "var(--_filled)" };
const ringed: CSSProperties = { opacity: "calc(1 - var(--_filled))" };

/** The six shapes, drawn in a 16-unit box. Filled and ring forms are both drawn; the influence picks one. */
function Glyph({ status }: { status: StepState }) {
  const spin = useRef<SVGGElement>(null);
  const { influence } = useSansa();
  useEffect(() => {
    const el = spin.current;
    if (status !== "running" || !el || typeof el.animate !== "function") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let a: Animation | null = null;
    const start = () => {
      a?.cancel();
      a = null;
      if (reduce.matches) return;
      const root = el.ownerSVGElement ?? el;
      const duration = toMs(getComputedStyle(root).getPropertyValue("--sui-stepstatus-spin"), 1000);
      const spokes = readNumber(root, "--_spokes", 0) >= 0.5;
      a = el.animate([{ rotate: "0deg" }, { rotate: "360deg" }], { duration, easing: spokes ? "steps(8, end)" : "linear", iterations: Infinity });
    };
    start();
    reduce.addEventListener("change", start);
    return () => {
      reduce.removeEventListener("change", start);
      a?.cancel();
    };
  }, [status, influence]);

  const mark = { fill: "none", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round" } as const;
  switch (status) {
    case "queued":
      return <circle cx="8" cy="8" r="6.25" {...mark} strokeDasharray="2.2 2.7" />;
    case "running":
      return (
        <g ref={spin} style={{ transformOrigin: "8px 8px", transformBox: "view-box" }}>
          <g style={{ opacity: "calc(1 - var(--_spokes))" }}>
            <circle cx="8" cy="8" r="6.25" {...mark} style={{ opacity: "var(--_track)" }} />
            <path d="M8 1.75a6.25 6.25 0 0 1 6.25 6.25" {...mark} />
          </g>
          <g style={{ opacity: "var(--_spokes)" }} {...mark}>
            {Array.from({ length: 8 }, (_, i) => (
              <line key={i} x1="8" y1="1.75" x2="8" y2="4.5" transform={`rotate(${i * 45} 8 8)`} style={{ opacity: 0.25 + (0.75 * i) / 7 }} />
            ))}
          </g>
        </g>
      );
    case "done":
      return (
        <>
          <g style={filled}>
            <circle cx="8" cy="8" r="7" fill="currentColor" />
            <path d="M5 8.25l2 2 4-4.25" fill="none" stroke="var(--sui-surface)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <g style={ringed} {...mark}>
            <circle cx="8" cy="8" r="6.25" />
            <path d="M5.5 8.25l1.75 1.75 3.25-3.75" />
          </g>
        </>
      );
    case "failed":
      return (
        <>
          <g style={filled}>
            <circle cx="8" cy="8" r="7" fill="currentColor" />
            <path d="M5.75 5.75l4.5 4.5M10.25 5.75l-4.5 4.5" fill="none" stroke="var(--sui-surface)" strokeWidth="1.6" strokeLinecap="round" />
          </g>
          <g style={ringed} {...mark}>
            <circle cx="8" cy="8" r="6.25" />
            <path d="M6 6l4 4M10 6l-4 4" />
          </g>
        </>
      );
    case "waiting":
      return (
        <>
          <g style={filled}>
            <circle cx="8" cy="8" r="7" fill="currentColor" />
            <path d="M6.5 5.5v5M9.5 5.5v5" fill="none" stroke="var(--sui-surface)" strokeWidth="1.6" strokeLinecap="round" />
          </g>
          <g style={ringed} {...mark}>
            <circle cx="8" cy="8" r="6.25" />
            <path d="M6.75 6v4M9.25 6v4" />
          </g>
        </>
      );
    case "stopped":
      return (
        <>
          <circle cx="8" cy="8" r="6.25" {...mark} />
          <rect x="5.75" y="5.75" width="4.5" height="4.5" rx="0.75" fill="currentColor" />
        </>
      );
  }
}

/** Where a step, task or run stands, by shape and color, with the status in words for screen readers or on screen. */
export function StepStatus({ status, label = false, className, ...props }: StepStatusProps) {
  const words = stepStateLabel[status];
  const shown = label === true ? words : label === false ? null : label;
  return (
    <span className={cx("sui-stepstatus", className)} data-status={status} {...props}>
      <svg className="sui-stepstatus-glyph" viewBox="0 0 16 16" role={shown == null ? "img" : undefined} aria-label={shown == null ? words : undefined} aria-hidden={shown == null ? undefined : true}>
        <Glyph status={status} />
      </svg>
      {shown != null && <span className="sui-stepstatus-label">{shown}</span>}
    </span>
  );
}
