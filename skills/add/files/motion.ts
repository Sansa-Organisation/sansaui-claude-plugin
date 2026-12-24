"use client";

import { useEffect, useState } from "react";

/** "120ms", "0.3s" or a bare number of ms, to milliseconds. */
export function toMs(value: string, fallback: number): number {
  const m = /^\s*([\d.]+)\s*(ms|s)?\s*$/.exec(value);
  if (!m) return fallback;
  return Number(m[1]) * (m[2] === "s" ? 1000 : 1);
}

/**
 * Splits a motion value such as "200ms cubic-bezier(0.2, 0, 0, 1)" or a spring token ("500ms linear(…)") into a
 * duration and an easing for the Web Animations API. Custom properties come back from getComputedStyle with their
 * var() references already substituted, so tokens arrive as plain text.
 */
export function readMotion(el: Element, name: string, fallback = { duration: 200, easing: "ease" }): { duration: number; easing: string } {
  const raw = getComputedStyle(el).getPropertyValue(name).trim();
  const m = /^([\d.]+m?s)\s*(.*)$/.exec(raw);
  if (!m) return fallback;
  return { duration: toMs(m[1]!, fallback.duration), easing: m[2]?.trim() || "linear" };
}

/** Reads a numeric custom property, such as a duration in ms written as a plain number. */
export function readNumber(el: Element, name: string, fallback: number): number {
  const n = Number.parseFloat(getComputedStyle(el).getPropertyValue(name));
  return Number.isFinite(n) ? n : fallback;
}

const REDUCE = "(prefers-reduced-motion: reduce)";

export const prefersReducedMotion = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(REDUCE).matches;

/** True while the person asks for reduced motion; follows changes. */
export function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia(REDUCE);
    const on = () => setReduce(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduce;
}

/** Hidden from sight, read by screen readers. */
export const visuallyHidden = { position: "absolute", width: 1, height: 1, margin: -1, padding: 0, overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap", border: 0 } as const;
