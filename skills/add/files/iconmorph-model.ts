"use client";

/**
 * Turns one line drawing into another by moving its strokes. Both drawings are cut into strokes, each stroke finds the
 * nearest one on the other side, and the two are sampled at the same places along their length, corners included. A
 * stroke turns as it travels instead of shrinking through its middle, and one without a partner slides under the
 * nearest line of the other icon, so nothing pops in or fades. Plain functions, no DOM.
 */

export type Point = readonly [number, number];

export interface MorphDrawing {
  /** SVG path data; every "M" starts a stroke. */
  d: string;
  /** Side of the square it is drawn on. Default 16. */
  grid?: number;
  /** Filled as well as stroked, as play and pause are. */
  fill?: boolean;
}

/** One stroke, measured along its length. */
export interface Track {
  closed: boolean;
  length: number;
  /** Points close together, with how far along each lies, 0 to 1. */
  points: Point[];
  along: number[];
  /** Where segments meet, 0 to 1: kept exactly, so corners stay sharp. */
  joints: number[];
  /** The joints that turn sharply. */
  corners: number[];
}

type Cubic = [Point, Point, Point, Point];

const hypot = Math.hypot;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/* ------------------------------------------------------------------ paths ---------------------------------------- */

/** An elliptical arc as cubic curves of at most a quarter turn each. */
function arcToCubics(from: Point, rx: number, ry: number, tilt: number, large: boolean, sweep: boolean, to: Point): Cubic[] {
  if (from[0] === to[0] && from[1] === to[1]) return [];
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  if (!rx || !ry) return [[from, from, to, to]];
  const phi = (tilt * Math.PI) / 180, cos = Math.cos(phi), sin = Math.sin(phi);
  const dx = (from[0] - to[0]) / 2, dy = (from[1] - to[1]) / 2;
  const x1 = cos * dx + sin * dy, y1 = -sin * dx + cos * dy;
  const grow = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (grow > 1) {
    rx *= Math.sqrt(grow);
    ry *= Math.sqrt(grow);
  }
  const den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - den) / den));
  const cx1 = (k * rx * y1) / ry, cy1 = (-k * ry * x1) / rx;
  const cx = cos * cx1 - sin * cy1 + (from[0] + to[0]) / 2, cy = sin * cx1 + cos * cy1 + (from[1] + to[1]) / 2;
  const a0 = Math.atan2((y1 - cy1) / ry, (x1 - cx1) / rx);
  let da = Math.atan2((-y1 - cy1) / ry, (-x1 - cx1) / rx) - a0;
  if (sweep && da < 0) da += 2 * Math.PI;
  if (!sweep && da > 0) da -= 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(da) / (Math.PI / 2) - 1e-9)), step = da / n, h = (4 / 3) * Math.tan(step / 4);
  const place = (x: number, y: number): Point => [cos * rx * x - sin * ry * y + cx, sin * rx * x + cos * ry * y + cy];
  return Array.from({ length: n }, (_, i): Cubic => {
    const a = a0 + i * step, b = a + step;
    return [
      i ? place(Math.cos(a), Math.sin(a)) : from,
      place(Math.cos(a) - h * Math.sin(a), Math.sin(a) + h * Math.cos(a)),
      place(Math.cos(b) + h * Math.sin(b), Math.sin(b) - h * Math.cos(b)),
      i === n - 1 ? to : place(Math.cos(b), Math.sin(b)),
    ];
  });
}

const COUNT: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

/** Path data as strokes of cubic curves. All SVG commands, absolute and relative; throws on anything else. */
export function parsePath(d: string): { curves: Cubic[]; closed: boolean }[] {
  const out: { curves: Cubic[]; closed: boolean }[] = [];
  const parts = d.match(/[a-zA-Z][^a-zA-Z]*/g) ?? [];
  let at: Point = [0, 0], start: Point = [0, 0], handle: Point | null = null, was = "";
  let stroke: { curves: Cubic[]; closed: boolean } | null = null;
  const line = (to: Point) => {
    stroke ??= (out.push({ curves: [], closed: false }), out[out.length - 1]!);
    if (hypot(to[0] - at[0], to[1] - at[1]) > 1e-6) stroke.curves.push([at, [mix(at[0], to[0], 1 / 3), mix(at[1], to[1], 1 / 3)], [mix(at[0], to[0], 2 / 3), mix(at[1], to[1], 2 / 3)], to]);
    at = to;
  };
  const curve = (b: Point, c: Point, to: Point) => {
    stroke ??= (out.push({ curves: [], closed: false }), out[out.length - 1]!);
    stroke.curves.push([at, b, c, to]);
    at = to;
  };
  for (const part of parts) {
    const letter = part[0]!, up = letter.toUpperCase(), rel = letter !== up, need = COUNT[up];
    if (need === undefined) throw new Error(`Not a path command: "${letter}"`);
    // Arc flags may run into the next number ("0 01.5"), so arcs are read with flags of one digit.
    const n = "\\s*,?\\s*([+-]?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[+-]?\\d+)?)", f = "\\s*,?\\s*([01])";
    const nums = up === "A"
      ? [...part.slice(1).matchAll(new RegExp(n + n + n + f + f + n + n, "gi"))].flatMap((m) => m.slice(1).map(Number))
      : (part.slice(1).match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi) ?? []).map(Number);
    if (need ? !nums.length || nums.length % need !== 0 : nums.length) throw new Error(`Wrong number of values in "${part.trim()}"`);
    for (let i = 0; i < Math.max(1, need ? nums.length / need : 1); i++) {
      const v = nums.slice(i * need, (i + 1) * need);
      const [ox, oy] = rel ? at : [0, 0];
      const p = (j: number): Point => [v[j]! + ox, v[j + 1]! + oy];
      const command: string = up === "M" && i ? "L" : up;
      if (command === "M") {
        at = start = p(0);
        stroke = null;
      } else if (command === "L") line(p(0));
      else if (command === "H") line([v[0]! + ox, at[1]]);
      else if (command === "V") line([at[0], v[0]! + oy]);
      else if (command === "Z") {
        line(start);
        if (stroke) (stroke as { closed: boolean }).closed = true;
        stroke = null;
      } else if (command === "A") {
        const to = p(5);
        for (const c of arcToCubics(at, v[0]!, v[1]!, v[2]!, v[3] === 1, v[4] === 1, to)) curve(c[1], c[2], c[3]);
      } else if (command === "C" || command === "S") {
        const smooth = command === "S";
        const b: Point = smooth ? (handle && "CS".includes(was) ? [2 * at[0] - handle[0], 2 * at[1] - handle[1]] : at) : p(0);
        const c = p(smooth ? 0 : 2), to = p(smooth ? 2 : 4);
        curve(b, c, to);
        handle = c;
      } else {
        const q: Point = command === "T" ? (handle && "QT".includes(was) ? [2 * at[0] - handle[0], 2 * at[1] - handle[1]] : at) : p(0);
        const to = p(command === "T" ? 0 : 2), from = at;
        curve([mix(from[0], q[0], 2 / 3), mix(from[1], q[1], 2 / 3)], [mix(to[0], q[0], 2 / 3), mix(to[1], q[1], 2 / 3)], to);
        handle = q;
      }
      if (!"CSQT".includes(command)) handle = null;
      was = command;
    }
  }
  return out.filter((s) => s.curves.length);
}

/* ----------------------------------------------------------------- strokes --------------------------------------- */

const turn = (a: Point, b: Point, c: Point) => {
  const x1 = b[0] - a[0], y1 = b[1] - a[1], x2 = c[0] - b[0], y2 = c[1] - b[1];
  return Math.abs(Math.atan2(x1 * y2 - y1 * x2, x1 * x2 + y1 * y2));
};

function measure(points: Point[], marks: number[], closed: boolean): Track {
  const far = [0];
  for (let i = 1; i < points.length; i++) far.push(far[i - 1]! + hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]));
  const length = far[far.length - 1]!;
  const along = far.map((f) => (length ? f / length : 0));
  const joints = marks.map((i) => along[i]!);
  const corners = marks.filter((i) => {
    const before = i ? points[i - 1]! : closed ? points[points.length - 2]! : null;
    const after = i < points.length - 1 ? points[i + 1]! : closed ? points[1]! : null;
    return before && after && turn(before, points[i]!, after) > 0.5;
  }).map((i) => along[i]!);
  return { closed, length, points, along, joints, corners };
}

const STEPS = 16;

function toTrack(curves: Cubic[], closed: boolean, k: number): Track {
  const points: Point[] = [[curves[0]![0][0] * k, curves[0]![0][1] * k]], marks = [0];
  for (const [a, b, c, d] of curves) {
    for (let i = 1; i <= STEPS; i++) {
      const t = i / STEPS, u = 1 - t, wa = u * u * u, wb = 3 * u * u * t, wc = 3 * u * t * t, wd = t * t * t;
      points.push([(wa * a[0] + wb * b[0] + wc * c[0] + wd * d[0]) * k, (wa * a[1] + wb * b[1] + wc * c[1] + wd * d[1]) * k]);
    }
    marks.push(points.length - 1);
  }
  return measure(points, marks, closed);
}

/** The point a share of the way along a stroke. Closed strokes go round and round. */
export function pointAt(track: Track, share: number): Point {
  const t = track.closed ? share - Math.floor(share) : Math.max(0, Math.min(1, share));
  const { along, points } = track;
  let lo = 0, hi = along.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    along[mid]! <= t ? (lo = mid) : (hi = mid);
  }
  const span = along[hi]! - along[lo]!, u = span ? (t - along[lo]!) / span : 0;
  return [mix(points[lo]![0], points[hi]![0], u), mix(points[lo]![1], points[hi]![1], u)];
}

/** Part of an open stroke, as a stroke of its own. */
function cut(track: Track, from: number, to: number): Track {
  const points: Point[] = [pointAt(track, from)], marks = [0];
  track.along.forEach((a, i) => {
    if (a <= from + 1e-6 || a >= to - 1e-6) return;
    points.push(track.points[i]!);
    if (track.joints.includes(a)) marks.push(points.length - 1);
  });
  points.push(pointAt(track, to));
  marks.push(points.length - 1);
  return measure(points, marks, false);
}

export interface Glyph {
  /** The drawing as it was given, shown at rest. */
  d: string;
  fill: boolean;
  tracks: Track[];
}

const area = (t: Track) => t.points.reduce((s, p, i) => {
  const q = t.points[(i + 1) % t.points.length]!;
  return s + p[0] * q[1] - q[0] * p[1];
}, 0) / 2;

const scaled = (d: string, k: number) => (k === 1 ? d : parsePath(d).map((s) => {
  const at = (p: Point) => `${round(p[0] * k)} ${round(p[1] * k)}`;
  return `M${at(s.curves[0]![0])}${s.curves.map((c) => `C${at(c[1])} ${at(c[2])} ${at(c[3])}`).join("")}${s.closed ? "Z" : ""}`;
}).join(""));

/** Reads a drawing, brought to the shared 16 unit grid. */
export function toGlyph({ d, grid = 16, fill = false }: MorphDrawing): Glyph {
  const k = 16 / grid;
  return { d: scaled(d, k), fill, tracks: parsePath(d).map((s) => toTrack(s.curves, s.closed, k)) };
}

/* ----------------------------------------------------------------- matching -------------------------------------- */

/** An open stroke traced to its end and back, so it can open into a loop, and a loop can fold flat onto it. */
function doubled(t: Track): Track {
  const n = t.points.length;
  const points = [...t.points, ...t.points.slice(0, n - 1).reverse()];
  const back = (a: number) => 1 - a / 2;
  const both = (list: number[]) => [...new Set([...list.map((a) => a / 2), ...list.map(back)])].sort((x, y) => x - y);
  return { closed: true, length: t.length * 2, points, along: [...t.along.map((a) => a / 2), ...t.along.slice(0, n - 1).reverse().map(back)], joints: both(t.joints), corners: both([0, ...t.corners, 1]).filter((c) => c < 1) };
}

type Knot = [number, number];

/** Which places on two strokes belong together: knots from (0, 0) to (1, 1), straight in between. */
interface Match {
  /** Where the second stroke starts, and which way it is followed. */
  from: number;
  dir: 1 | -1;
  /** Where the first stroke starts: at one of its corners, for loops. */
  start: number;
  knots: Knot[];
  cost: number;
}

const wrap = (t: number) => t - Math.floor(t);

/** From the shared position `u` to a place on one side. */
const along = (knots: Knot[], u: number, side: 0 | 1) => {
  for (let i = 1; i < knots.length; i++) {
    const a = knots[i - 1]!, b = knots[i]!, lo = (a[0] + a[1]) / 2, hi = (b[0] + b[1]) / 2;
    if (u <= hi || i === knots.length - 1) return mix(a[side], b[side], hi > lo ? (u - lo) / (hi - lo) : 0);
  }
  return u;
};

/** And back again. */
const where = (knots: Knot[], t: number, side: 0 | 1) => {
  for (let i = 1; i < knots.length; i++) {
    const a = knots[i - 1]!, b = knots[i]!;
    if (t <= b[side] || i === knots.length - 1) return mix((a[0] + a[1]) / 2, (b[0] + b[1]) / 2, b[side] > a[side] ? (t - a[side]) / (b[side] - a[side]) : 0);
  }
  return t;
};

/** Pairs the corners of two strokes in order, each with the nearest, so straight edges stay straight on the way. */
function knotsFor(ca: number[], cb: number[], spotA: (t: number) => Point, spotB: (t: number) => Point): Knot[] {
  const flip = ca.length > cb.length, few = flip ? cb : ca, many = flip ? ca : cb, n = few.length, m = many.length;
  const far = (i: number, j: number) => {
    const [ta, tb] = flip ? [many[j]!, few[i]!] : [few[i]!, many[j]!], p = spotA(ta), q = spotB(tb);
    return (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + 60 * (ta - tb) ** 2;
  };
  // best[i][j]: the first i of the shorter list placed among the first j of the longer one.
  const best = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, () => (i ? Infinity : 0)));
  for (let i = 1; i <= n; i++) for (let j = i; j <= m; j++) best[i]![j] = Math.min(best[i]![j - 1]!, best[i - 1]![j - 1]! + far(i - 1, j - 1));
  const knots: Knot[] = [[1, 1]];
  for (let i = n, j = m; i > 0; j--) {
    if (best[i]![j] === best[i]![j - 1]) continue;
    knots.push(flip ? [many[j - 1]!, few[i - 1]!] : [few[i - 1]!, many[j - 1]!]);
    i--;
  }
  knots.push([0, 0]);
  return knots.reverse();
}

const inside = (list: number[]) => list.filter((t) => t > 1e-3 && t < 1 - 1e-3).sort((x, y) => x - y);

/**
 * The start point, direction and pairing that move the points least. Two loops are followed the same way round, so
 * neither turns inside out.
 */
function align(a: Track, b: Track): Match {
  const closed = a.closed, n = 20;
  let best: Match = { from: 0, dir: 1, start: 0, knots: [[0, 0], [1, 1]], cost: Infinity };
  const consider = (start: number, from: number, dir: 1 | -1) => {
    const spotA = (t: number) => pointAt(a, start + t), spotB = (t: number) => pointAt(b, from + dir * t);
    const ca = inside(closed ? a.corners.map((c) => wrap(c - start)) : a.corners);
    const cb = inside(closed ? b.corners.map((c) => wrap((c - from) * dir)) : b.corners.map((c) => (dir > 0 ? c : 1 - c)));
    const knots = knotsFor(ca, cb, spotA, spotB);
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const u = i / (closed ? n : n - 1), p = spotA(along(knots, u, 0)), q = spotB(along(knots, u, 1));
      sum += (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
    }
    // A hair better is not better: keeps the plain start for shapes that are the same all round.
    if (sum / n < best.cost - 1e-6) best = { from, dir, start, knots, cost: sum / n };
  };
  if (!closed) {
    consider(0, 0, 1);
    consider(0, 1, -1);
    return best;
  }
  const sa = area(a), sb = area(b), flat = Math.abs(sa) < 0.01 || Math.abs(sb) < 0.01;
  const dirs: (1 | -1)[] = flat ? [1, -1] : [Math.sign(sa) === Math.sign(sb) ? 1 : -1];
  const around = Array.from({ length: 40 }, (_, i) => i / 40);
  // Corner on corner where both have them; otherwise every start is tried.
  const starts: Knot[] = a.corners.length && b.corners.length ? a.corners.flatMap((c) => b.corners.map((d): Knot => [c, d]))
    : a.corners.length ? around.map((d): Knot => [a.corners[0]!, d])
      : around.concat(b.corners).map((d): Knot => [0, d]);
  for (const dir of dirs) for (const [start, from] of starts) consider(start, from, dir);
  return best;
}

/** Two strokes of one kind: if only one is a loop, the other is traced there and back. */
const alike = (a: Track, b: Track): [Track, Track] => (a.closed === b.closed ? [a, b] : a.closed ? [a, doubled(b)] : [doubled(a), b]);

/** Splits an open stroke at its sharpest-placed corner until there are `count` strokes, or no corner is left. */
function splitTo(tracks: Track[], count: number): Track[] {
  const out = [...tracks];
  while (out.length < count) {
    let pick = -1, at = 0, score = 0;
    out.forEach((t, i) => {
      if (t.closed) return;
      for (const c of t.corners) {
        const s = Math.min(c, 1 - c) * t.length;
        if (s > score) (pick = i), (at = c), (score = s);
      }
    });
    if (pick < 0) break;
    const t = out[pick]!;
    out.splice(pick, 1, cut(t, 0, at), cut(t, at, 1));
  }
  return out;
}

/** Gives each stroke of the shorter list its own partner in the longer one, at the least total movement. */
export function assign(cost: number[][]): number[] {
  const n = cost.length, m = cost[0]?.length ?? 0;
  if (!n) return [];
  if (m > 14) {
    const taken = new Set<number>();
    return cost.map((row) => {
      let best = -1;
      row.forEach((c, j) => !taken.has(j) && (best < 0 || c < row[best]!) && (best = j));
      taken.add(best);
      return best;
    });
  }
  let layer = new Map<number, { total: number; picks: number[] }>([[0, { total: 0, picks: [] }]]);
  for (const row of cost) {
    const next = new Map<number, { total: number; picks: number[] }>();
    for (const [used, s] of layer) {
      row.forEach((c, j) => {
        const key = used | (1 << j);
        if (key === used) return;
        const total = s.total + c, old = next.get(key);
        if (!old || total < old.total) next.set(key, { total, picks: [...s.picks, j] });
      });
    }
    layer = next;
  }
  return [...layer.values()].reduce((a, b) => (b.total < a.total ? b : a)).picks;
}

/** Where a stroke with no partner goes: the spot on the other icon nearest to its middle or either end. */
export function hidingPlace(track: Track, others: Track[]): Point {
  let best: Point = pointAt(track, 0.5), least = Infinity;
  for (const [share, bias] of [[0, 0], [0.5, 0.4], [1, 0.2]] as const) {
    const p = pointAt(track, share);
    for (const o of others) for (const q of o.points) {
      const far = hypot(p[0] - q[0], p[1] - q[1]) + bias;
      if (far < least) (least = far), (best = q);
    }
  }
  return best;
}

interface Pair {
  closed: boolean;
  n: number;
  /** Middles of both ends of the journey. */
  ca: Point;
  cb: Point;
  /** How far the stroke turns on the way. */
  turn: number;
  /** Never swings past either end: strokes that slide out of sight, and loops that fold flat. */
  still?: boolean;
  /** Points around the middle; the end's are turned back, so only the change of shape is left to mix. */
  a: Point[];
  b: Point[];
}

const middle = (pts: Point[]): Point => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];

function pairUp(pa: Point[], pb: Point[], closed: boolean): Pair {
  const ca = middle(pa), cb = middle(pb);
  let dot = 0, cross = 0;
  pa.forEach((p, i) => {
    const q = pb[i]!, ax = p[0] - ca[0], ay = p[1] - ca[1], bx = q[0] - cb[0], by = q[1] - cb[1];
    dot += ax * bx + ay * by;
    cross += ax * by - ay * bx;
  });
  const angle = hypot(dot, cross) > 1e-6 ? Math.atan2(cross, dot) : 0;
  const cos = Math.cos(-angle), sin = Math.sin(-angle);
  return {
    closed, n: pa.length, ca, cb, turn: angle,
    a: pa.map((p) => [p[0] - ca[0], p[1] - ca[1]]),
    b: pb.map((q) => {
      const x = q[0] - cb[0], y = q[1] - cb[1];
      return [cos * x - sin * y, sin * x + cos * y];
    }),
  };
}

const SAMPLES = 32;

/** Matching points on two strokes: evenly spaced, plus every joint of either, so both ends are drawn exactly. */
function samplePair(x: Track, y: Track): Pair {
  const [a, b] = alike(x, y), { from, dir, start, knots } = align(a, b), closed = a.closed;
  const us = Array.from({ length: SAMPLES + 1 }, (_, i) => i / SAMPLES);
  for (const j of a.joints) us.push(where(knots, closed ? wrap(j - start) : j, 0));
  for (const j of b.joints) us.push(where(knots, closed ? wrap((j - from) * dir) : dir > 0 ? j : 1 - j, 1));
  us.sort((m, n) => m - n);
  const at = us.filter((u, i) => (!i || u - us[i - 1]! > 1e-4) && !(closed && u > 1 - 1e-4));
  const pair = pairUp(at.map((u) => pointAt(a, start + along(knots, u, 0))), at.map((u) => pointAt(b, from + dir * along(knots, u, 1))), closed);
  // A loop folded flat would open again past its end.
  return x.closed === y.closed ? pair : { ...pair, still: true };
}

export interface Morph {
  from: Glyph;
  to: Glyph;
  pairs: Pair[];
}

/** Works out the whole change from one drawing to another once; `morphPath` then draws any moment of it. */
export function planMorph(from: Glyph, to: Glyph): Morph {
  // A stroke with a corner becomes two when the other icon has two open strokes for it, as the check does for the plus.
  const open = (g: Glyph) => g.tracks.filter((t) => !t.closed).length;
  const a = splitTo(from.tracks, Math.min(open(to), to.tracks.length)), b = splitTo(to.tracks, Math.min(open(from), from.tracks.length));
  const flip = a.length > b.length, few = flip ? b : a, many = flip ? a : b;
  // Leaving a stroke without a partner costs what it then has to move, so the one that fits worst is left out.
  const hide = many.map((y) => {
    const q = hidingPlace(y, few);
    return { q, cost: y.points.reduce((s, p) => s + (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2, 0) / y.points.length };
  });
  const cost = few.map((x) => many.map((y, j) => {
    const moved = align(...alike(x, y)).cost;
    // A stroke both icons have stays where it is.
    if (moved < 0.01 && Math.abs(x.length - y.length) < 0.1) return -1000;
    return moved + (x.length - y.length) ** 2 * 0.02 + (x.closed === y.closed ? 0 : 2) - hide[j]!.cost;
  }));
  const picks = assign(cost);
  const pairs = few.map((x, i) => (flip ? samplePair(many[picks[i]!]!, x) : samplePair(x, many[picks[i]!]!)));
  many.forEach((y, j) => {
    if (picks.includes(j)) return;
    const ts = [...new Set(Array.from({ length: SAMPLES + 1 }, (_, i) => i / SAMPLES).concat(y.joints))].sort((m, n) => m - n);
    const shape = ts.map((t) => (y.closed && t >= 1 ? y.points[y.points.length - 1]! : pointAt(y, t))), dot = ts.map(() => hide[j]!.q);
    pairs.push({ ...(flip ? pairUp(shape, dot, false) : pairUp(dot, shape, false)), still: true });
  });
  return { from, to, pairs };
}

const round = (v: number) => Math.round(v * 100) / 100;

/** The strokes at a moment of the change: 0 is the start, 1 the end; a spring may run a little past either. */
export function morphPoints(m: Morph, at: number): { points: Point[]; closed: boolean }[] {
  return m.pairs.map(({ a, b, ca, cb, turn: angle, closed, still }) => {
    const p = still ? Math.max(0, Math.min(1, at)) : at;
    const cos = Math.cos(angle * p), sin = Math.sin(angle * p), cx = mix(ca[0], cb[0], p), cy = mix(ca[1], cb[1], p);
    return {
      closed,
      points: a.map((q, i): Point => {
        const x = mix(q[0], b[i]![0], p), y = mix(q[1], b[i]![1], p);
        return [cx + cos * x - sin * y, cy + sin * x + cos * y];
      }),
    };
  });
}

export function morphPath(m: Morph, p: number): string {
  if (p === 0) return m.from.d;
  if (p === 1) return m.to.d;
  return morphPoints(m, p).map((s) => `M${s.points.map((q) => `${round(q[0])} ${round(q[1])}`).join("L")}${s.closed ? "Z" : ""}`).join("");
}

/** What is on screen now as a drawing of its own, so a third icon can take over in the middle of a change. */
export function freeze(m: Morph, p: number): Glyph {
  const strokes = morphPoints(m, p).filter((s) => {
    const q = s.points[0]!;
    return s.points.some((x) => hypot(x[0] - q[0], x[1] - q[1]) > 0.2);
  });
  return {
    d: morphPath(m, p),
    fill: p < 0.5 ? m.from.fill : m.to.fill,
    tracks: strokes.map((s) => {
      const points = s.closed ? [...s.points, s.points[0]!] : s.points;
      return measure(points, [0, points.length - 1, ...points.map((_, i) => i).filter((i) => i > 0 && i < points.length - 1 && turn(points[i - 1]!, points[i]!, points[i + 1]!) > 0.35)].sort((x, y) => x - y), s.closed);
    }),
  };
}

/* ------------------------------------------------------------------ icons ---------------------------------------- */

const line = (d: string): MorphDrawing => ({ d, grid: 24 });
const solid = (d: string): MorphDrawing => ({ d, grid: 24, fill: true });

const bell = "M4.98 15.75l.74-1.27c.18-.31.28-.67.28-1.04V10a6 6 0 0 1 12 0v3.44c0 .37.1.73.28 1.04l.74 1.27c.45.78-.12 1.75-1.02 1.75H6c-.9 0-1.47-.97-1.02-1.75zM9.75 20.75a2.4 2.4 0 0 0 4.5 0";
const speaker = "M11 6.87c0-.72-.86-1.11-1.4-.63L6.74 8.79c-.16.13-.35.21-.56.21H3.84c-.46 0-.84.38-.84.84v4.32c0 .46.38.84.84.84h2.34c.21 0 .4.08.56.21l2.86 2.55c.54.48 1.4.09 1.4-.63z";
const lid = "M2.5 12C5 7.5 8.3 5.5 12 5.5s7 2 9.5 6.5c-2.5 4.5-5.8 6.5-9.5 6.5S5 16.5 2.5 12z";
const mic = "M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21";
const slash = "M4 4l16 16";
const lock = "M7.1 10.5h9.8a2.1 2.1 0 0 1 2.1 2.1v6.3a2.1 2.1 0 0 1-2.1 2.1H7.1A2.1 2.1 0 0 1 5 18.9v-6.3a2.1 2.1 0 0 1 2.1-2.1z";
const heart = "M12 20.5S3 15.5 3 9.25A4.75 4.75 0 0 1 12 7a4.75 4.75 0 0 1 9 2.25C21 15.5 12 20.5 12 20.5z";
const star = "M11.42 3.71c.22-.5.94-.5 1.16 0l2.15 4.89c.09.21.29.35.52.38l5.32.54c.54.05.76.73.35 1.09l-3.99 3.56c-.17.15-.24.38-.19.6l1.13 5.22c.11.54-.46.96-.93.68l-4.62-2.69c-.2-.11-.44-.11-.64 0l-4.62 2.69c-.47.28-1.04-.14-.93-.68l1.13-5.22c.05-.22-.02-.45-.19-.6l-3.99-3.56c-.41-.36-.19-1.04.35-1.09l5.32-.54c.23-.03.43-.17.52-.38z";

/**
 * The built-in icons, on a 24 unit grid: the shapes of icons.tsx, with their strokes in the order that pairs them best.
 * Any one turns into any other.
 */
export const morphIcons = {
  // Play is drawn as two halves, so that each half becomes a bar of pause.
  play: solid("M6.5 4.75L12.25 8.25V15.75L6.5 19.25zM12.25 8.25L18.5 12L12.25 15.75z"),
  pause: solid("M6 5H9.5V19H6zM14.5 5H18V19H14.5z"),
  stop: solid("M6 6H18V18H6z"),
  menu: line("M4 6h16M4 12h16M4 18h16"),
  close: line("M5.5 5.5l13 13M18.5 5.5l-13 13"),
  plus: line("M12 5v14M5 12h14"),
  minus: line("M5 12h14"),
  check: line("M5 12.5L9.5 17L19 7.5"),
  search: line("M11 18A7 7 0 1 0 11 4a7 7 0 0 0 0 14zM16 16l5 5"),
  copy: line("M15 5.5v-.75a.75.75 0 0 0-.75-.75H6.1A2.1 2.1 0 0 0 4 6.1v8.15c0 .41.34.75.75.75h.75M11.1 9h6.8a2.1 2.1 0 0 1 2.1 2.1v6.8a2.1 2.1 0 0 1-2.1 2.1h-6.8A2.1 2.1 0 0 1 9 17.9v-6.8A2.1 2.1 0 0 1 11.1 9z"),
  sun: line("M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 1.9V4.7M19.14 4.86L17.16 6.84M22.1 12H19.3M19.14 19.14L17.16 17.16M12 22.1V19.3M4.86 19.14L6.84 17.16M1.9 12H4.7M4.86 4.86L6.84 6.84"),
  moon: line("M20.5 14A9 9 0 1 1 10 3.5 7.5 7.5 0 0 0 20.5 14z"),
  "arrow-up": line("M12 20V4M6 10l6-6 6 6"),
  "arrow-right": line("M4 12h16M14 6l6 6-6 6"),
  "arrow-down": line("M12 4v16M18 14l-6 6-6-6"),
  "arrow-left": line("M20 12H4M10 18l-6-6 6-6"),
  "chevron-up": line("M5 15.5l7-7 7 7"),
  "chevron-right": line("M8.5 5l7 7-7 7"),
  "chevron-down": line("M5 8.5l7 7 7-7"),
  "chevron-left": line("M15.5 5l-7 7 7 7"),
  eye: line(`${lid}M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z`),
  "eye-off": line(`${lid}${slash}`),
  lock: line(`${lock}M8 10.5v-3a4 4 0 0 1 8 0v3M12 14.5V17`),
  unlock: line(`${lock}M8 10.5V7a4 4 0 0 1 7.75-1.4M12 14.5V17`),
  sound: line(`${speaker}M14.5 9a4.25 4.25 0 0 1 0 6M17.5 6a8.5 8.5 0 0 1 0 12`),
  mute: line(`${speaker}M15 9.5l5 5M20 9.5l-5 5`),
  bell: line(bell),
  "bell-off": line(`${bell}${slash}`),
  mic: line(mic),
  "mic-off": line(`${mic}${slash}`),
  expand: line("M14 10L20 4M14 4h6v6M10 14L4 20M10 20H4v-6"),
  collapse: line("M20 4L14 10M20 10h-6V4M4 20L10 14M4 14h6v6"),
  heart: line(heart),
  "heart-filled": solid(heart),
  star: line(star),
  "star-filled": solid(star),
  list: line("M4 4h6.25v6.25H4zM13.75 7.125H20M4 13.75h6.25V20H4zM13.75 16.875H20"),
  grid: line("M4 4h6.25v6.25H4zM13.75 4H20v6.25H13.75zM4 13.75h6.25V20H4zM13.75 13.75H20V20H13.75z"),
  download: line("M12 3.5V15M7.25 10.25L12 15l4.75-4.75M4 15v2.9A2.1 2.1 0 0 0 6.1 20h11.8a2.1 2.1 0 0 0 2.1-2.1V15"),
  send: line("M12 20V4M6 10l6-6 6 6"),
} satisfies Record<string, MorphDrawing>;

export type MorphIconName = keyof typeof morphIcons;
