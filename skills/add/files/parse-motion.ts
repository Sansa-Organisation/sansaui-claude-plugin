"use client";

/** "1000ms cubic-bezier(0.2, 0, 0, 1)" or "0.5s ease-out" to a duration and control points. */
export function parseMotion(raw: string, fallback: { ms: number; ease: [number, number, number, number] }) {
  const d = /(-?[\d.]+)(ms|s)\b/.exec(raw);
  const ms = d ? Number.parseFloat(d[1]!) * (d[2] === "s" ? 1000 : 1) : fallback.ms;
  const b = /cubic-bezier\(([^)]+)\)/.exec(raw);
  const named: Record<string, [number, number, number, number]> = { linear: [0, 0, 1, 1], ease: [0.25, 0.1, 0.25, 1], "ease-in": [0.42, 0, 1, 1], "ease-out": [0, 0, 0.58, 1], "ease-in-out": [0.42, 0, 0.58, 1] };
  const pts = b ? (b[1]!.split(",").map((v) => Number.parseFloat(v)) as [number, number, number, number]) : (Object.entries(named).find(([k]) => new RegExp(`(^|\\s)${k}(\\s|$)`).test(raw))?.[1] ?? fallback.ease);
  return { ms: Number.isFinite(ms) ? ms : fallback.ms, ease: pts.length === 4 && pts.every(Number.isFinite) ? pts : fallback.ease };
}
