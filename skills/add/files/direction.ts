"use client";

/** Reading direction helpers. Plain functions, no React, so the tests can import them. */

export type Direction = "ltr" | "rtl";

/** True when the element lays out right to left, whether from a `dir` attribute or CSS. */
export const isRtl = (el: Element | null | undefined): boolean => !!el && typeof getComputedStyle === "function" && getComputedStyle(el).direction === "rtl";

/**
 * Which way a horizontal arrow key moves along the reading direction: +1 towards the end (next, more), -1 towards the
 * start (previous, less), 0 for any other key. In right-to-left text ArrowLeft goes forwards and ArrowRight back.
 */
export function inlineStep(key: string, rtl: boolean): -1 | 0 | 1 {
  if (key === "ArrowRight") return rtl ? -1 : 1;
  if (key === "ArrowLeft") return rtl ? 1 : -1;
  return 0;
}

/**
 * Like `inlineStep`, plus the vertical arrows for controls that move along a value: ArrowUp is +1 and ArrowDown is -1
 * in every direction, as on a slider.
 */
export function valueStep(key: string, rtl: boolean): -1 | 0 | 1 {
  if (key === "ArrowUp") return 1;
  if (key === "ArrowDown") return -1;
  return inlineStep(key, rtl);
}

/** A pointer's horizontal movement in reading-direction terms: positive towards the end of the line. */
export const inlineDelta = (dx: number, rtl: boolean): number => (rtl ? -dx : dx);

/** How far an element's start edge sits from another's start edge, in pixels along the reading direction. */
export function inlineOffset(el: Element, from: Element, rtl: boolean): number {
  const a = el.getBoundingClientRect();
  const b = from.getBoundingClientRect();
  return rtl ? b.right - a.right : a.left - b.left;
}

/**
 * How far a scroller is scrolled from its start, positive in both directions. Browsers report `scrollLeft` as zero
 * or negative in right-to-left scrollers.
 */
export const scrollFromStart = (el: Element, rtl: boolean): number => (rtl ? -el.scrollLeft : el.scrollLeft);

/** The `scrollLeft` that scrolls `distance` pixels from the start. */
export const scrollLeftFor = (distance: number, rtl: boolean): number => (rtl ? -distance : distance);

/**
 * Style for an icon that points along the line (a back or forward arrow, a chevron to the next page, a send arrow):
 * mirrored in right-to-left pages. Leave icons that do not point that way alone: play, checks, clocks, logos.
 * Reads --sui-dir, which SansaUI sets to 1 or -1 on its root.
 */
export const mirrorInRtl = { scale: "var(--sui-dir, 1) 1" } as const;
