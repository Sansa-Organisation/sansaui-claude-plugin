"use client";

/**
 * Springs for things people grab. Every value keeps its own speed, so a new target can be set at any moment and the
 * movement bends towards it without a jump. Solved exactly for any step, so a slow frame never makes it explode.
 * Plain functions, no DOM.
 */

export interface SpringSpec {
  /** How hard it pulls, in 1/s² for a mass of one. 200 is relaxed, 800 is crisp. */
  stiffness: number;
  /** 1 arrives without passing the target; 0.6 passes it and comes back. */
  damping: number;
}

export interface Spring {
  x: number;
  /** Units per second. */
  v: number;
  to: number;
}

export const spring = (x: number, to = x, v = 0): Spring => ({ x, v, to });

/** Moves a spring on by `ms` and says whether it is still moving. `rest` is how close counts as there. */
export function stepSpring(s: Spring, { stiffness, damping }: SpringSpec, ms: number, rest = 0.02): boolean {
  const w = Math.sqrt(Math.max(1, stiffness)), t = ms / 1000, d = s.x - s.to;
  if (damping >= 1) {
    const k = s.v + w * d, e = Math.exp(-w * t);
    s.x = s.to + (d + k * t) * e;
    s.v = (s.v - w * k * t) * e;
  } else {
    const z = Math.max(0.05, damping), wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * t);
    const b = (s.v + z * w * d) / wd, cos = Math.cos(wd * t), sin = Math.sin(wd * t);
    s.x = s.to + e * (d * cos + b * sin);
    s.v = e * (s.v * cos - (z * w * b + wd * d) * sin);
  }
  if (Math.abs(s.x - s.to) < rest && Math.abs(s.v) < rest * w) {
    s.x = s.to;
    s.v = 0;
    return false;
  }
  return true;
}

/** The same spring, tighter or looser, and with more or less bounce. */
export const tune = (spec: SpringSpec, stiffness: number, calm = 0): SpringSpec => ({ stiffness: spec.stiffness * stiffness, damping: Math.min(1, spec.damping + calm) });

/** How far something let go at `v` units per second still travels while friction stops it. */
export const coast = (v: number, friction = 5) => v / friction;

/** Past either end the hand meets more and more resistance: 0 gives nothing, and it never passes `room`. */
export function rubber(v: number, lo: number, hi: number, room: number): number {
  const over = v < lo ? v - lo : v > hi ? v - hi : 0;
  if (!over) return v;
  const give = room * (1 - 1 / (1 + Math.abs(over) / (room * 1.8)));
  return over < 0 ? lo - give : hi + give;
}

/** The speed of a pointer over its last tenth of a second, so a pause before letting go counts as a stop. */
export class Pace {
  private samples: { t: number; x: number; y: number }[] = [];
  add(t: number, x: number, y: number) {
    this.samples.push({ t, x, y });
    while (this.samples.length > 2 && t - this.samples[0]!.t > 100) this.samples.shift();
  }
  /** Units per second at time `now`. */
  read(now: number): { x: number; y: number } {
    const recent = this.samples.filter((s) => now - s.t <= 100);
    const a = recent[0], b = recent[recent.length - 1];
    if (!a || !b || b.t - a.t < 4) return { x: 0, y: 0 };
    const s = Math.max(16, now - a.t) / 1000;
    return { x: (b.x - a.x) / s, y: (b.y - a.y) / s };
  }
}
