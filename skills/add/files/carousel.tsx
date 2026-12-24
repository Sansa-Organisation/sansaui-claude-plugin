"use client";

import { type KeyboardEvent, type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";
import { cx } from "./lib";
import { inlineOffset, inlineStep, isRtl, scrollFromStart, scrollLeftFor } from "./direction";
import { ChevronLeftIcon, ChevronRightIcon, PauseIcon, PlayIcon } from "./icon-set";

export interface CarouselProps {
  /** One node per slide. */
  slides: ReactNode[];
  /** What the slides are, e.g. "Featured projects". */
  "aria-label": string;
  /** Each slide's name. Default "n of N". */
  slideLabel?: (index: number, count: number) => string;
  /** Advance on its own. Off by default; a pause button comes with it. */
  autoplay?: boolean;
  /** Milliseconds between slides while playing. Default 5000. */
  interval?: number;
  index?: number;
  defaultIndex?: number;
  onIndexChange?: (index: number) => void;
  className?: string;
}

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The WAI-ARIA carousel with tabs for picking a slide. Slides snap in a scroll container, so touch swipes and
 * trackpads work natively; buttons and dots scroll it. Autoplay is off unless asked for, and stops while the pointer
 * is over it, while focus is inside it, and when its pause button is pressed.
 */
export function Carousel({ slides, "aria-label": label, slideLabel = (i, n) => `${i + 1} of ${n}`, autoplay = false, interval = 5000, index, defaultIndex = 0, onIndexChange, className }: CarouselProps) {
  const id = useId();
  const count = slides.length;
  const [inner, setInner] = useState(defaultIndex);
  const current = Math.min(Math.max(index ?? inner, 0), Math.max(count - 1, 0));
  const viewport = useRef<HTMLDivElement>(null);
  const dots = useRef<(HTMLButtonElement | null)[]>([]);
  const [playing, setPlaying] = useState(autoplay);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  // Set while a button or dot drives the scroll, so the scroll handler doesn't fight it with in-between slides.
  const target = useRef<number | null>(null);

  const report = useCallback(
    (i: number) => {
      if (index === undefined) setInner(i);
      if (i !== current) onIndexChange?.(i);
    },
    [index, current, onIndexChange],
  );

  const scrollTo = useCallback((i: number) => {
    const vp = viewport.current;
    const slide = vp?.children[i] as HTMLElement | undefined;
    if (!vp || !slide) return;
    target.current = i;
    const rtl = isRtl(vp);
    const max = vp.scrollWidth - vp.clientWidth;
    // Measured from the first slide along the reading direction, so right-to-left pages scroll the other way.
    const to = Math.min(inlineOffset(slide, vp.firstElementChild!, rtl), max);
    vp.scrollTo({ left: scrollLeftFor(Math.max(0, to), rtl), behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, []);

  const go = (i: number) => {
    const next = ((i % count) + count) % count;
    report(next);
    scrollTo(next);
  };

  // A controlled index from outside scrolls the viewport to it.
  useEffect(() => {
    if (index !== undefined) scrollTo(index);
  }, [index, scrollTo]);

  // Swipes and trackpad scrolls set the current slide from where the scroll settles.
  useEffect(() => {
    const vp = viewport.current;
    if (!vp) return;
    let frame = 0;
    let settle: number | undefined;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const kids = Array.from(vp.children) as HTMLElement[];
        if (!kids.length) return;
        const rtl = isRtl(vp);
        const scrolled = scrollFromStart(vp, rtl);
        const atEnd = scrolled >= vp.scrollWidth - vp.clientWidth - 2;
        const gap = kids.map((k) => Math.abs(inlineOffset(k, kids[0]!, rtl) - scrolled));
        let best = 0;
        gap.forEach((g, i) => {
          if (g < gap[best]!) best = i;
        });
        if (atEnd) best = kids.length - 1;
        if (target.current === null) report(best);
        else if (best === target.current) target.current = null;
      });
      window.clearTimeout(settle);
      settle = window.setTimeout(() => (target.current = null), 700);
    };
    vp.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      vp.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
    };
  }, [report]);

  const running = playing && !hovered && !focused && count > 1;
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => go(current + 1), interval);
    return () => window.clearInterval(t);
  });

  const onDotKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    // Left and Right follow the reading direction: in right-to-left pages ArrowLeft goes to the next slide.
    const by = inlineStep(e.key, isRtl(e.currentTarget));
    const moves: Record<string, number> = { Home: 0, End: count - 1, ...(by ? { [e.key]: i + by } : null) };
    if (!(e.key in moves)) return;
    e.preventDefault();
    const next = ((moves[e.key]! % count) + count) % count;
    go(next);
    dots.current[next]?.focus();
  };

  return (
    <section
      className={cx("sui-carousel", className)}
      aria-roledescription="carousel"
      aria-label={label}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setFocused(false)}
    >
      <div className="sui-carousel-stage">
        <div className="sui-carousel-viewport" ref={viewport} aria-live={playing ? "off" : "polite"} id={`${id}-slides`}>
          {slides.map((slide, i) => (
            <div
              key={i}
              id={`${id}-slide-${i}`}
              className="sui-carousel-slide"
              role="tabpanel"
              aria-roledescription="slide"
              aria-label={slideLabel(i, count)}
              // Off-screen slides keep their content out of the tab order and the reading order.
              inert={i !== current}
            >
              {slide}
            </div>
          ))}
        </div>
        <button type="button" className="sui-carousel-arrow sui-carousel-prev" aria-controls={`${id}-slides`} aria-label="Previous slide" onClick={() => go(current - 1)} disabled={count < 2}>
          <ChevronLeftIcon />
        </button>
        <button type="button" className="sui-carousel-arrow sui-carousel-next" aria-controls={`${id}-slides`} aria-label="Next slide" onClick={() => go(current + 1)} disabled={count < 2}>
          <ChevronRightIcon />
        </button>
      </div>
      <div className="sui-carousel-nav">
        {autoplay && (
          <button type="button" className="sui-carousel-pause" aria-label={playing ? "Stop automatic slide show" : "Start automatic slide show"} onClick={() => setPlaying((p) => !p)}>
            {playing ? (
              <PauseIcon size={14} />
            ) : (
              <PlayIcon size={14} />
            )}
          </button>
        )}
        <div className="sui-carousel-dots" role="tablist" aria-label="Slides">
          {slides.map((_, i) => (
            <button
              key={i}
              ref={(el) => {
                dots.current[i] = el;
              }}
              type="button"
              role="tab"
              className="sui-carousel-dot"
              aria-label={`Slide ${i + 1}`}
              aria-selected={i === current}
              aria-controls={`${id}-slide-${i}`}
              tabIndex={i === current ? 0 : -1}
              data-selected={i === current ? "" : undefined}
              onClick={() => go(i)}
              onKeyDown={(e) => onDotKey(e, i)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
