"use client";

/* The run as a picture to scale: what each lane was doing when, packed into rows, and the chain of spans that decided
   how long the whole run took. Plain functions, no DOM. */

/** What an agent can be doing. Waiting means waiting on a person. */
export type AgentSpanKind = "thinking" | "tool" | "waiting";

/** One stretch of work, or of waiting. */
export interface AgentSpan {
  id: string;
  kind: AgentSpanKind;
  /** What it was: a tool's name, or a few words. */
  label: string;
  /** When it began, as an ISO string. */
  start: string;
  /** When it ended. Leave it out while it is still going. */
  end?: string;
  /** The id of the sub-agent that did it. Leave it out for the main agent. */
  agent?: string;
  /** The spans it had to wait for. Without this, it is taken to follow whatever ended last before it began. */
  after?: string[];
  /** True when it did not work. */
  failed?: boolean;
  /** What came of it, in a sentence or two. */
  detail?: string;
}

/** A sub-agent, which gets a lane of its own. */
export interface AgentHelper {
  id: string;
  /** Its name: "Test runner". */
  name: string;
}

/** A span with its times counted in milliseconds from the start of the run. */
export interface PlacedSpan extends AgentSpan {
  from: number;
  to: number;
  /** Still going at `now`. */
  open: boolean;
  /** The row inside its lane: spans that overlap sit under each other. */
  row: number;
  /** Part of the chain that decided how long the run took. */
  slowest: boolean;
}

export interface TimelineLane {
  id: string;
  label: string;
  rows: number;
  spans: PlacedSpan[];
}

export interface TimelineLayout {
  lanes: TimelineLane[];
  /** Every span, in the order they began. */
  spans: PlacedSpan[];
  /** Length of the run so far. */
  total: number;
  /** When the run began, in milliseconds since 1970. */
  t0: number;
  /** The chain that decided the length, first to last. */
  path: PlacedSpan[];
  /** True while any span is still going. */
  live: boolean;
}

/** Two events this close count as one straight after the other. */
const TOUCH = 50;

/** Lays the spans out. `now` ends the ones still going, in milliseconds since 1970. */
export function layoutTimeline(spans: AgentSpan[], helpers: AgentHelper[], now: number): TimelineLayout {
  const starts = spans.map((s) => Date.parse(s.start));
  const t0 = starts.length ? Math.min(...starts) : now;
  const placed: PlacedSpan[] = spans.map((s, i) => {
    const from = starts[i]! - t0;
    return { ...s, from, to: Math.max(from, (s.end ? Date.parse(s.end) : now) - t0), open: !s.end, row: 0, slowest: false };
  });
  placed.sort((a, b) => a.from - b.from || a.to - b.to);
  const lane = (id: string, label: string, own: PlacedSpan[]): TimelineLane => {
    const ends: number[] = [];
    for (const s of own) {
      let row = ends.findIndex((e) => e <= s.from + 1);
      if (row < 0) row = ends.length;
      ends[row] = s.to;
      s.row = row;
    }
    return { id, label, rows: Math.max(1, ends.length), spans: own };
  };
  const main = (k: AgentSpanKind) => placed.filter((s) => !s.agent && s.kind === k);
  const lanes = [
    lane("thinking", "Thinking", main("thinking")),
    lane("tool", "Tools", main("tool")),
    lane("waiting", "Waiting on you", main("waiting")),
    ...helpers.map((h) => lane(h.id, h.name, placed.filter((s) => s.agent === h.id))),
  ].filter((l) => l.spans.length);
  const path = slowestPath(placed);
  for (const s of path) s.slowest = true;
  return { lanes, spans: placed, total: Math.max(0, ...placed.map((s) => s.to)), t0, path, live: placed.some((s) => s.open) };
}

/**
 * The chain that decided how long the run took. It starts from the span that ended last and steps back, each time to
 * the one it waited for that ended last. Shorten anything on it and the run gets shorter; nothing else can do that.
 */
export function slowestPath(spans: PlacedSpan[]): PlacedSpan[] {
  if (!spans.length) return [];
  const byId = new Map(spans.map((s) => [s.id, s]));
  const latest = (list: PlacedSpan[]) => list.reduce<PlacedSpan | undefined>((a, b) => (!a || b.to > a.to || (b.to === a.to && b.from < a.from) ? b : a), undefined);
  const out: PlacedSpan[] = [];
  const seen = new Set<string>();
  let at = latest(spans);
  while (at && !seen.has(at.id)) {
    seen.add(at.id);
    out.unshift(at);
    const cur: PlacedSpan = at;
    const named = cur.after?.map((id) => byId.get(id)).filter((s): s is PlacedSpan => !!s && !seen.has(s.id));
    at = named?.length ? latest(named) : latest(spans.filter((s) => !seen.has(s.id) && s.to <= cur.from + TOUCH && s.from < cur.from));
  }
  return out;
}

/** Time taken by some spans, without counting an overlap twice. */
export function coveredTime(spans: PlacedSpan[]): number {
  let sum = 0, end = -Infinity;
  for (const s of [...spans].sort((a, b) => a.from - b.from)) {
    sum += Math.max(0, s.to - Math.max(s.from, end));
    end = Math.max(end, s.to);
  }
  return sum;
}

export interface PathParts extends Record<AgentSpanKind, number> {
  /** Time on the way when nothing on the path was going on: a handover, or a step still to be started. */
  between: number;
}

/** The whole run told along its slowest path: time in each kind of work, and between steps. The parts add up to `total`. */
export function pathParts(path: PlacedSpan[], total: number): PathParts {
  const out: PathParts = { thinking: 0, tool: 0, waiting: 0, between: 0 };
  let at = 0;
  for (const s of path) {
    if (s.from > at) (out.between += s.from - at), (at = s.from);
    // Steps on the path can overlap when the order was named; the shared time counts once.
    if (s.to > at) (out[s.kind] += s.to - at), (at = s.to);
  }
  out.between += Math.max(0, total - at);
  return out;
}

/** Rounds lengths of time to whole `unit`s so that they still add up to their rounded sum. */
export function roundTogether(parts: number[], unit: number): number[] {
  const low = parts.map((p) => Math.floor(p / unit));
  let left = Math.round(parts.reduce((a, b) => a + b, 0) / unit) - low.reduce((a, b) => a + b, 0);
  const order = parts.map((p, i) => ({ i, rest: p / unit - low[i]! })).sort((a, b) => b.rest - a.rest);
  for (const { i } of order) if (left-- > 0) low[i]!++;
  return low.map((n) => n * unit);
}

/** What each lane is doing at one moment. A lane with nothing going on has an empty list. */
export function stateAt(layout: TimelineLayout, ms: number): { lane: TimelineLane; spans: PlacedSpan[] }[] {
  return layout.lanes.map((lane) => ({ lane, spans: lane.spans.filter((s) => s.from <= ms && (ms < s.to || (ms === s.to && ms === layout.total))) }));
}

const STEPS = [100, 200, 500, 1e3, 2e3, 5e3, 1e4, 1.5e4, 3e4, 6e4, 1.2e5, 3e5, 6e5, 9e5, 1.8e6, 3.6e6, 7.2e6, 1.44e7, 4.32e7, 8.64e7];

/** Round moments to write under a time axis: about `count` of them, starting at 0 and never past the end. */
export function timeTicks(total: number, count: number): number[] {
  if (total <= 0) return [0];
  const want = total / Math.max(1, count);
  const step = STEPS.find((s) => s >= want) ?? Math.ceil(want / 8.64e7) * 8.64e7;
  return Array.from({ length: Math.floor(total / step) + 1 }, (_, i) => i * step);
}

/** 0:07, 2:05, 1:02:05: a moment in the run, with tenths when the whole run is short. */
export function clock(ms: number, tenths = false): string {
  const t = tenths ? Math.round(ms / 100) / 10 : Math.floor(ms / 1000);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  const sec = tenths ? s.toFixed(1).padStart(4, "0") : String(s).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** The span an arrow key goes to: along the same row for left and right, to the nearest in time one row up or down. */
export function neighbour(layout: TimelineLayout, id: string | null, key: string): PlacedSpan | null {
  const rows = layout.lanes.flatMap((l) => Array.from({ length: l.rows }, (_, r) => l.spans.filter((s) => s.row === r)));
  const flat = rows.flat();
  if (!flat.length) return null;
  if (key === "Home") return layout.spans[0]!;
  if (key === "End") return layout.spans[layout.spans.length - 1]!;
  const y = rows.findIndex((r) => r.some((s) => s.id === id));
  if (y < 0) return layout.spans[0]!;
  const row = rows[y]!, x = row.findIndex((s) => s.id === id), cur = row[x]!;
  if (key === "ArrowRight") return row[x + 1] ?? cur;
  if (key === "ArrowLeft") return row[x - 1] ?? cur;
  const next = rows[y + (key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : 0)];
  if (!next?.length) return cur;
  const mid = (cur.from + cur.to) / 2;
  const gap = (s: PlacedSpan) => (mid < s.from ? s.from - mid : mid > s.to ? mid - s.to : 0);
  return next.reduce((a, b) => (gap(b) < gap(a) ? b : a));
}
