"use client";

import { type SVGProps, useCallback, useLayoutEffect, useRef } from "react";
import { cx } from "./lib";
import { mirrorInRtl } from "./direction";
import { freeze, type Glyph, type Morph, type MorphDrawing, type MorphIconName, morphIcons, morphPath, planMorph, toGlyph } from "./iconmorph-model";
import { prefersReducedMotion } from "./motion";
import { readSpring, useLoop } from "./playful";
import { spring, stepSpring, tune } from "./spring-model";

export interface IconMorphProps extends Omit<SVGProps<SVGSVGElement>, "children" | "path"> {
  /**
   * Which icon shows. Change it and the strokes move to the new one; change it back halfway and they turn round. One of
   * the built-in names (see `morphIcons`), or your own drawing: `{ d: "M4 12h16", grid: 24 }`.
   */
  icon: MorphIconName | MorphDrawing;
  /** Width and height in pixels. Default 16. */
  size?: number;
  /** Line width in pixels. Default: the influence's line for icons. */
  strokeWidth?: number;
  /** Names the icon for screen readers. Leave it out inside a button whose own label says what it does. */
  label?: string;
  /** Mirrors the icon in right-to-left pages, for arrows and chevrons that mean back or forward. */
  directional?: boolean;
}

const known = new Map<string, Glyph>();
const glyphOf = (icon: MorphIconName | MorphDrawing): Glyph => {
  const drawing: MorphDrawing = typeof icon === "string" ? morphIcons[icon] : icon;
  const key = `${drawing.d}|${drawing.grid ?? 16}|${drawing.fill ? 1 : 0}`;
  let g = known.get(key);
  if (!g) known.set(key, (g = toGlyph(drawing)));
  return g;
};

/**
 * An icon that turns into another by moving its own strokes: play into pause, menu into close, plus into check, or any
 * pair of the forty built in, or paths of your own. Use it inside a button whose meaning changes, with the label
 * changing too. It is quick, it can be turned round in the middle, and it keeps its speed when it is. How much it
 * swings comes from the influence. Under reduced motion the new icon is simply there.
 */
export function IconMorph({ icon, size = 16, strokeWidth, label, directional = false, className, style, ...props }: IconMorphProps) {
  const glyph = glyphOf(icon);
  const path = useRef<SVGPathElement>(null);
  const morph = useRef<Morph | null>(null);
  const p = useRef(spring(1));
  const shown = useRef(glyph);

  const paint = useCallback(() => {
    const el = path.current, m = morph.current;
    if (!el || !m) return;
    const x = Math.max(-0.25, Math.min(1.25, p.current.x)), t = Math.max(0, Math.min(1, x));
    el.setAttribute("d", morphPath(m, x));
    el.setAttribute("fill-opacity", String((m.from.fill ? 1 - t : 0) + (m.to.fill ? t : 0)));
  }, []);

  const { wake, stop } = useLoop((ms) => {
    const el = path.current;
    if (!el) return false;
    const moving = stepSpring(p.current, tune(readSpring(el), 0.8), ms, 0.002);
    paint();
    return moving;
  });

  useLayoutEffect(() => {
    if (glyph === shown.current) return;
    shown.current = glyph;
    const m = morph.current, s = p.current;
    if (prefersReducedMotion()) {
      stop();
      morph.current = null;
      return;
    }
    if (m && glyph === m.to) s.to = 1;
    else if (m && glyph === m.from) s.to = 0;
    else {
      // At rest the last change ended on one of its two icons; in between, whatever is on screen is the start.
      const start = !m ? before.current : s.x === 1 ? m.to : s.x === 0 ? m.from : freeze(m, s.x);
      morph.current = planMorph(start, glyph);
      p.current = spring(0, 1);
    }
    // React has just written the new icon's path; keep showing where the strokes really are.
    paint();
    wake();
  }, [glyph, paint, stop, wake]);
  const before = useRef(glyph);
  useLayoutEffect(() => {
    before.current = glyph;
  }, [glyph]);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      stroke="currentColor"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cx("sui-playful-icon", className)}
      style={{
        strokeWidth: strokeWidth ?? `var(--sui-base-icon-line${size >= 20 ? "-large, 1.5px" : ", 1.4px"})`,
        strokeLinecap: "var(--sui-base-icon-ends, round)" as "round",
        strokeLinejoin: "var(--sui-base-icon-joins, round)" as "round",
        ...(directional && mirrorInRtl),
        ...style,
      }}
      {...props}
    >
      <path ref={path} d={glyph.d} vectorEffect="non-scaling-stroke" fill="currentColor" fillOpacity={glyph.fill ? 1 : 0} />
    </svg>
  );
}
