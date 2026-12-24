"use client";

import { type HTMLAttributes, useEffect, useLayoutEffect, useRef, useState } from "react";
import { cx } from "./lib";
import { prefersReducedMotion, readMotion, readNumber, toMs } from "./motion";

type SpanProps = Omit<HTMLAttributes<HTMLSpanElement>, "children">;

const cssValue = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(name).trim();

export interface TextRevealProps extends SpanProps {
  children: string;
}

/**
 * A passage that arrives word by word the first time a third of it scrolls into view, on the influence's popup open
 * curve. Screen readers read the whole text once; nothing moves under reduced motion.
 */
export function TextReveal({ children, className, ...props }: TextRevealProps) {
  const root = useRef<HTMLSpanElement>(null);
  const words = children.split(/(\s+)/).filter(Boolean);

  // Before paint: set each word in its starting pose, paused, so nothing flashes in place before it animates.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || typeof el.animate !== "function" || prefersReducedMotion() || typeof IntersectionObserver === "undefined") return;
    const { duration, easing } = readMotion(el, "--sui-texteffect-enter", { duration: 300, easing: "ease-out" });
    const stagger = readNumber(el, "--sui-texteffect-stagger", 60);
    const rise = cssValue(el, "--sui-texteffect-rise") || "0.35em";
    const spans = Array.from(el.querySelectorAll<HTMLSpanElement>(".sui-texteffect-word"));
    const animations = spans.map((s, i) =>
      s.animate([{ opacity: 0, transform: `translateY(${rise})` }, { opacity: 1, transform: "none" }], { duration: Math.max(duration, 1), easing, delay: i * stagger, fill: "backwards" }),
    );
    for (const a of animations) a.pause();
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        for (const a of animations) a.play();
        io.disconnect();
      },
      { threshold: 0.33 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      for (const a of animations) a.cancel();
    };
  }, [children]);

  return (
    <span ref={root} className={cx("sui-texteffect", className)} {...props}>
      <span className="sui-texteffect-sr">{children}</span>
      {/* Each word is a box of its own, so without a direction of its own an English line would run backwards in a right-to-left page. */}
      <span aria-hidden="true" dir="auto">
        {words.map((w, i) => (/^\s+$/.test(w) ? w : <span key={i} className="sui-texteffect-word">{w}</span>))}
      </span>
    </span>
  );
}

export interface TextShimmerProps extends SpanProps {
  children: string;
}

/**
 * A label with a highlight running across it, for something in progress ("Generating summary"). The label is real text
 * in its muted color; the highlight is an aria-hidden copy, so it reads normally and stays legible in forced colors.
 */
export function TextShimmer({ children, className, ...props }: TextShimmerProps) {
  const glint = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = glint.current;
    if (!el || typeof el.animate !== "function") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let a: Animation | null = null;
    const start = () => {
      a?.cancel();
      a = null;
      if (reduce.matches) return;
      const duration = toMs(cssValue(el, "--sui-texteffect-shimmer-duration"), 2000);
      a = el.animate([{ backgroundPosition: "100% 0" }, { backgroundPosition: "0% 0" }], { duration, easing: "linear", iterations: Infinity });
    };
    start();
    reduce.addEventListener("change", start);
    return () => {
      reduce.removeEventListener("change", start);
      a?.cancel();
    };
  }, []);
  return (
    <span className={cx("sui-texteffect-shimmer", className)} {...props}>
      {children}
      <span ref={glint} className="sui-texteffect-glint" aria-hidden="true">
        {children}
      </span>
    </span>
  );
}

export interface TextMorphProps extends SpanProps {
  children: string;
  /** Reads each new word in a polite live region. Leave off inside a button, whose name already changes. */
  announce?: boolean;
}

/**
 * One word changing to another: the old one leaves on the influence's close curve while the new one arrives on its
 * open curve, and the width follows so the text around it moves smoothly.
 */
export function TextMorph({ children, announce = false, className, ...props }: TextMorphProps) {
  const [items, setItems] = useState([{ key: 0, text: children }]);
  const box = useRef<HTMLSpanElement>(null);
  const seq = useRef(0);
  const last = useRef(children);

  useLayoutEffect(() => {
    if (children === last.current) return;
    last.current = children;
    seq.current += 1;
    // Under reduced motion the new word simply replaces the old.
    setItems((xs) => (prefersReducedMotion() ? [{ key: seq.current, text: children }] : [...xs.slice(-1), { key: seq.current, text: children }]));
  }, [children]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el || items.length < 2 || typeof el.animate !== "function") return;
    const [out, inc] = Array.from(el.querySelectorAll<HTMLSpanElement>(".sui-texteffect-morph-item")).slice(-2);
    if (!out || !inc) return;
    const enter = readMotion(el, "--sui-texteffect-enter", { duration: 250, easing: "ease-out" });
    const exit = readMotion(el, "--sui-texteffect-exit", { duration: 150, easing: "ease-in" });
    const rise = cssValue(el, "--sui-texteffect-rise") || "0.35em";
    const from = out.offsetWidth;
    const to = inc.offsetWidth;
    const done = inc.animate([{ opacity: 0, transform: `translateY(${rise})`, filter: "blur(2px)" }, { opacity: 1, transform: "none", filter: "none" }], { duration: Math.max(enter.duration, 1), easing: enter.easing, fill: "backwards" });
    out.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateY(calc(-1 * ${rise}))` }], { duration: Math.max(exit.duration, 1), easing: exit.easing, fill: "forwards" });
    el.animate([{ width: `${from}px` }, { width: `${to}px` }], { duration: Math.max(enter.duration, 1), easing: enter.easing });
    const key = items[items.length - 1]!.key;
    done.onfinish = () => setItems((xs) => xs.filter((x) => x.key === key));
    return () => {
      done.onfinish = null;
    };
  }, [items]);

  return (
    <span className={cx("sui-texteffect-morph", className)} {...props}>
      <span className="sui-texteffect-sr" aria-live={announce ? "polite" : undefined}>
        {children}
      </span>
      <span ref={box} aria-hidden="true" style={{ display: "inline-grid", overflow: items.length > 1 ? "hidden" : undefined }}>
        {items.map((it) => (
          <span key={it.key} className="sui-texteffect-morph-item">
            {it.text}
          </span>
        ))}
      </span>
    </span>
  );
}
