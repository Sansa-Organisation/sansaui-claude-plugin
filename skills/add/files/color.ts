"use client";

/**
 * Color math for the color picker, with no dependencies: hex, HSV (what the area and hue strip move) and OKLCH (what
 * the palette is written in). sRGB to OKLab uses Björn Ottosson's published matrices. Going from OKLCH back to sRGB
 * lowers the chroma until the color fits the sRGB gamut, keeping its lightness and hue, so no channel is clipped.
 */

export interface Rgba {
  /** 0 to 255 */
  r: number;
  g: number;
  b: number;
  /** 0 to 1 */
  alpha: number;
}

export interface Hsv {
  /** 0 to 360 */
  h: number;
  /** 0 to 1 */
  s: number;
  v: number;
}

export interface Oklch {
  /** 0 to 1 */
  l: number;
  /** 0 to about 0.4 */
  c: number;
  /** 0 to 360 */
  h: number;
  alpha: number;
}

const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));

/** Reads #rgb, #rgba, #rrggbb or #rrggbbaa, with or without the #. Returns null for anything else. */
export function parseHex(input: string): Rgba | null {
  const s = input.trim().replace(/^#/, "");
  if (!/^[0-9a-f]+$/i.test(s) || ![3, 4, 6, 8].includes(s.length)) return null;
  const full = s.length <= 4 ? [...s].map((c) => c + c).join("") : s;
  const n = (i: number) => parseInt(full.slice(i, i + 2), 16);
  return { r: n(0), g: n(2), b: n(4), alpha: full.length === 8 ? Math.round((n(6) / 255) * 1000) / 1000 : 1 };
}

/** #rrggbb, or #rrggbbaa when the color is not opaque (or `alpha` is "always"). Lowercase. */
export function toHex({ r, g, b, alpha }: Rgba, withAlpha: "auto" | "always" | "never" = "auto"): string {
  const h = (n: number) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, "0");
  const a = withAlpha === "always" || (withAlpha === "auto" && alpha < 1) ? h(alpha * 255) : "";
  return `#${h(r)}${h(g)}${h(b)}${a}`;
}

export function rgbToHsv({ r, g, b }: Pick<Rgba, "r" | "g" | "b">): Hsv {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const d = max - Math.min(R, G, B);
  let h = 0;
  if (d) {
    if (max === R) h = ((G - B) / d) % 6;
    else if (max === G) h = (B - R) / d + 2;
    else h = (R - G) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return { h, s: max ? d / max : 0, v: max };
}

export function hsvToRgb({ h, s, v }: Hsv): Pick<Rgba, "r" | "g" | "b"> {
  const f = (n: number) => {
    const k = (n + ((((h % 360) + 360) % 360) / 60)) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return { r: Math.round(f(5) * 255), g: Math.round(f(3) * 255), b: Math.round(f(1) * 255) };
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

/** sRGB (0 to 255) to OKLCH. Hue is 0 for grays, where it has no meaning. */
export function rgbToOklch({ r, g, b, alpha }: Rgba): Oklch {
  const [R, G, B] = [r, g, b].map((x) => toLinear(x / 255)) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const Bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const c = Math.hypot(A, Bb);
  const h = c < 1e-4 ? 0 : ((Math.atan2(Bb, A) * 180) / Math.PI + 360) % 360;
  return { l: clamp(L), c: c < 1e-4 ? 0 : c, h, alpha };
}

/** OKLCH to linear sRGB, unclamped, so callers can tell whether the color is in gamut. */
function oklchToLinear({ l: L, c, h }: Pick<Oklch, "l" | "c" | "h">): [number, number, number] {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

const inGamut = (rgb: number[]) => rgb.every((x) => x >= -1e-6 && x <= 1 + 1e-6);

/**
 * OKLCH to sRGB. A color outside sRGB keeps its lightness and hue and loses chroma until it fits, rather than having
 * its channels clipped, which would shift its hue.
 */
export function oklchToRgb(color: Oklch): Rgba {
  let lin = oklchToLinear(color);
  if (!inGamut(lin)) {
    let lo = 0;
    let hi = color.c;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklchToLinear({ ...color, c: mid }))) lo = mid;
      else hi = mid;
    }
    lin = oklchToLinear({ ...color, c: lo });
  }
  const [r, g, b] = lin.map((x) => Math.round(clamp(fromLinear(clamp(x))) * 255)) as [number, number, number];
  return { r, g, b, alpha: color.alpha };
}

/** A CSS oklch() string, e.g. "oklch(62.8% 0.258 29.2)" or "oklch(62.8% 0.258 29.2 / 50%)". */
export function formatOklch({ l, c, h, alpha }: Oklch): string {
  const round = (n: number, d: number) => Number(n.toFixed(d));
  const a = alpha < 1 ? ` / ${round(alpha * 100, 1)}%` : "";
  return `oklch(${round(l * 100, 1)}% ${round(c, 3)} ${round(h, 1)}${a})`;
}
