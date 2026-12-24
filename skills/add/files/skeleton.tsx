"use client";

import { type CSSProperties, type HTMLAttributes, type ReactNode, type RefObject, useEffect, useRef } from "react";
import { cx } from "./lib";
import { useSansa } from "./provider";

const ms = (value: string, fallback: number) => {
  const m = /^\s*([\d.]+)\s*(ms|s)?\s*$/.exec(value);
  if (!m) return fallback;
  return Number(m[1]) * (m[2] === "s" ? 1000 : 1);
};

/**
 * Runs the influence's motion on one skeleton. Every animation starts at time zero of the document timeline, so all
 * skeletons on the page move in step however late they mount. Nothing runs under prefers-reduced-motion.
 */
function useSkeletonMotion(ref: RefObject<HTMLElement | null>) {
  const { influence } = useSansa();
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof el.animate !== "function") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let animation: Animation | null = null;
    const start = () => {
      animation?.cancel();
      animation = null;
      if (reduce.matches) return;
      const style = getComputedStyle(el);
      const kind = style.getPropertyValue("--sui-skeleton-motion").trim();
      const timing = { duration: ms(style.getPropertyValue("--sui-skeleton-duration"), 2000), easing: style.getPropertyValue("--sui-skeleton-easing").trim() || "ease-in-out", iterations: Infinity };
      if (kind === "pulse") {
        const min = Number(style.getPropertyValue("--sui-skeleton-pulse-min")) || 0.5;
        animation = el.animate([{ opacity: 1 }, { opacity: min }, { opacity: 1 }], timing);
      } else if (kind === "wave") {
        animation = el.animate([{ transform: "translateX(-100%)" }, { transform: "translateX(100%)" }], { ...timing, pseudoElement: "::before" });
      } else if (kind === "sweep") {
        // Carbon's skeleton keyframes: grow from the start, shrink to the end, grow back from the end, shrink to the start.
        const at = (offset: number, scale: number, origin: "left" | "right", opacity?: number) => ({ offset, transform: `scaleX(${scale})`, transformOrigin: origin, ...(opacity == null ? {} : { opacity }) });
        animation = el.animate(
          [at(0, 0, "left", 0.3), at(0.2, 1, "left", 1), at(0.28, 1, "right"), at(0.51, 0, "right"), at(0.58, 0, "right"), at(0.82, 1, "right"), at(0.83, 1, "left"), at(0.96, 0, "left"), at(1, 0, "left", 0.3)],
          { ...timing, pseudoElement: "::before" },
        );
      }
      if (animation) animation.startTime = 0;
    };
    start();
    reduce.addEventListener("change", start);
    return () => {
      reduce.removeEventListener("change", start);
      animation?.cancel();
    };
  }, [ref, influence]);
}

export interface SkeletonProps extends HTMLAttributes<HTMLSpanElement> {
  shape?: "line" | "circle" | "rect";
  /** For lines: how many. The last one is shorter. */
  lines?: number;
  /** Default 100% for lines and rects. */
  width?: string | number;
  /** Rect height, or circle size. Default 120px for a rect, 40px for a circle. */
  height?: string | number;
}

const len = (x: string | number | undefined) => (typeof x === "number" ? `${x}px` : x);

function Bone({ shape, width, height, style, className, ...props }: Omit<SkeletonProps, "lines">) {
  const ref = useRef<HTMLSpanElement>(null);
  useSkeletonMotion(ref);
  const vars: Record<string, string | undefined> = shape === "circle" ? { "--_size": len(height ?? width) } : shape === "rect" ? { "--_h": len(height) } : {};
  return <span ref={ref} aria-hidden="true" className={cx("sui-skeleton", className)} data-shape={shape} style={{ ...(vars as CSSProperties), width: shape === "circle" ? undefined : len(width), ...style }} {...props} />;
}

/** A placeholder in the shape of loading content. Hidden from screen readers; put it in a SkeletonRegion. */
export function Skeleton({ shape = "line", lines, ...props }: SkeletonProps) {
  if (shape === "line" && lines && lines > 1) {
    return (
      <span className="sui-skeleton-lines" aria-hidden="true">
        {Array.from({ length: lines }, (_, i) => (
          <Bone key={i} shape="line" {...props} style={i === lines - 1 ? { width: "calc(var(--sui-skeleton-last-line) * 1%)", ...props.style } : props.style} />
        ))}
      </span>
    );
  }
  return <Bone shape={shape} {...props} />;
}

export interface SkeletonRegionProps extends HTMLAttributes<HTMLDivElement> {
  loading: boolean;
  /** The placeholder shown while loading. */
  skeleton: ReactNode;
  /** Read in place of the skeleton while loading. Default "Loading". */
  label?: string;
  children?: ReactNode;
}

/** The region a skeleton stands in for: aria-busy while loading, then the content. */
export function SkeletonRegion({ loading, skeleton, label = "Loading", children, ...props }: SkeletonRegionProps) {
  return (
    <div aria-busy={loading || undefined} {...props}>
      {loading ? (
        <>
          <span className="sui-skeleton-label">{label}</span>
          {skeleton}
        </>
      ) : (
        children
      )}
    </div>
  );
}
