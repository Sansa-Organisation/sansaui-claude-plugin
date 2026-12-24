"use client";

/* The plan an agent and a person share: finding, moving and removing steps, and comparing two versions of it. Plain
   data in, plain data out, so it can be tested and used on a server. */

import type { StepState } from "./stepstatus";

/** One step of a plan. Steps can hold sub-steps, one level deep. */
export interface PlanStep {
  /** Unique in the whole plan, sub-steps included. The same id in a revision means the same step. */
  id: string;
  /** What the step does, in words: "Move the export job to the new queue". */
  title: string;
  /** A quieter line under the title. */
  detail?: string;
  /** The agent stops and asks before it starts this step. */
  askFirst?: boolean;
  /** Where the step stands. Leave it out for a step that has not started. */
  state?: StepState;
  /** How long it took, in milliseconds. */
  durationMs?: number;
  /** When it started, as an ISO string. A running step counts up from here. */
  startedAt?: string;
  /** How long the agent expects it to take, in milliseconds. */
  estimateMs?: number;
  /** The parts of the step. */
  steps?: PlanStep[];
}

/** One difference between the plan as it stands and the agent's new version. */
export interface PlanChange {
  /** The step's id. A step has at most one change. */
  id: string;
  kind: "added" | "dropped" | "reworded" | "moved";
  /** The step as it stands; missing when added. */
  before?: PlanStep;
  /** The step as proposed; missing when dropped. */
  after?: PlanStep;
  /** The step it belongs to, for a sub-step. */
  parentId?: string;
  /** Places in the list, counted from 1, when it moved. */
  from?: number;
  to?: number;
}

/** A step as the revision shows it: in its new place, with dropped steps still where they were. */
export interface PlanRow {
  step: PlanStep;
  change?: PlanChange;
  steps?: PlanRow[];
}

/** Work that has begun is history: it can no longer be edited, moved or dropped. */
export const hasStarted = (s: PlanStep) => s.state !== undefined && s.state !== "queued";

/** Where a step sits: the list it is in, its place there and the step above it. */
export function locate(steps: PlanStep[], id: string): { list: PlanStep[]; index: number; parentId?: string } | null {
  const index = steps.findIndex((s) => s.id === id);
  if (index >= 0) return { list: steps, index };
  for (const s of steps) {
    const i = s.steps?.findIndex((x) => x.id === id) ?? -1;
    if (i >= 0) return { list: s.steps!, index: i, parentId: s.id };
  }
  return null;
}

/** Changes the list a step lives in, copying only what is on the way. */
function editList(steps: PlanStep[], parentId: string | undefined, edit: (list: PlanStep[]) => PlanStep[]): PlanStep[] {
  if (!parentId) return edit(steps);
  return steps.map((s) => (s.id === parentId ? { ...s, steps: edit(s.steps ?? []) } : s));
}

export const patchStep = (steps: PlanStep[], id: string, patch: Partial<PlanStep>): PlanStep[] =>
  steps.map((s) => (s.id === id ? { ...s, ...patch } : s.steps ? { ...s, steps: patchStep(s.steps, id, patch) } : s));

export function removeStep(steps: PlanStep[], id: string): PlanStep[] {
  const at = locate(steps, id);
  if (!at) return steps;
  return editList(steps, at.parentId, (list) => list.filter((s) => s.id !== id));
}

export const insertStep = (steps: PlanStep[], step: PlanStep, index: number, parentId?: string): PlanStep[] =>
  editList(steps, parentId, (list) => {
    const at = Math.max(firstOpen(list), Math.min(list.length, index));
    return [...list.slice(0, at), step, ...list.slice(at)];
  });

/** The first place a step can still take: after everything that has started. */
export function firstOpen(list: PlanStep[]): number {
  let i = list.length;
  while (i > 0 && !hasStarted(list[i - 1]!)) i--;
  return i;
}

/** Moves a step within its own list. A step cannot go above work that has begun. */
export function moveStep(steps: PlanStep[], id: string, to: number): PlanStep[] {
  const at = locate(steps, id);
  if (!at || hasStarted(at.list[at.index]!)) return steps;
  const target = Math.max(firstOpen(at.list), Math.min(at.list.length - 1, to));
  if (target === at.index) return steps;
  return editList(steps, at.parentId, (list) => {
    const next = list.filter((s) => s.id !== id);
    next.splice(target, 0, at.list[at.index]!);
    return next;
  });
}

/** What the person is agreeing to: how many steps, how many stops to ask, and the time where the agent gave one. */
export function planSummary(steps: PlanStep[]): { steps: number; stops: number; estimateMs: number | null } {
  let stops = 0, ms = 0, known = steps.length > 0;
  for (const s of steps) {
    stops += (s.askFirst ? 1 : 0) + (s.steps?.filter((x) => x.askFirst).length ?? 0);
    const own = s.estimateMs ?? (s.steps?.length && s.steps.every((x) => x.estimateMs !== undefined) ? s.steps.reduce((n, x) => n + x.estimateMs!, 0) : undefined);
    if (own === undefined) known = false;
    else ms += own;
  }
  return { steps: steps.length, stops, estimateMs: known ? ms : null };
}

/** The ids that keep their order between two lists: the longest run both share. Everything else moved. */
function settled(before: string[], after: string[]): Set<string> {
  const place = new Map(before.map((id, i) => [id, i]));
  const seq = after.filter((id) => place.has(id));
  const best = seq.map(() => 1), prev = seq.map(() => -1);
  let end = -1;
  for (let i = 0; i < seq.length; i++) {
    for (let j = 0; j < i; j++) if (place.get(seq[j]!)! < place.get(seq[i]!)! && best[j]! + 1 > best[i]!) (best[i] = best[j]! + 1), (prev[i] = j);
    if (end < 0 || best[i]! > best[end]!) end = i;
  }
  const out = new Set<string>();
  for (let i = end; i >= 0; i = prev[i]!) out.add(seq[i]!);
  return out;
}

/** The step that a missing one stood after, looking back past others that are missing too. */
function placeBack<T>(rows: T[], idOf: (row: T) => string, id: string, before: PlanStep[]): number {
  for (let i = before.findIndex((s) => s.id === id) - 1; i >= 0; i--) {
    const at = rows.findIndex((r) => idOf(r) === before[i]!.id);
    if (at >= 0) return at + 1;
  }
  return 0;
}

/** A new wording, a new note, or a stop the agent adds: everything a person should see before agreeing. */
const reworded = (a: PlanStep, b: PlanStep) => a.title !== b.title || (a.detail ?? "") !== (b.detail ?? "") || (!!b.askFirst && !a.askFirst);

/** Two versions of a plan as one list, every difference marked where it falls. */
export function comparePlans(before: PlanStep[], after: PlanStep[], parentId?: string): PlanRow[] {
  const old = new Map(before.map((s) => [s.id, s]));
  const fresh = new Set(after.map((s) => s.id));
  const still = settled(before.map((s) => s.id), after.map((s) => s.id));
  // Places are counted among the steps both versions have, so an added step does not make the rest look moved.
  const keptBefore = before.filter((s) => fresh.has(s.id)).map((s) => s.id);
  const keptAfter = after.filter((s) => old.has(s.id)).map((s) => s.id);
  const rows: PlanRow[] = after.map((b) => {
    const a = old.get(b.id);
    if (!a) return { step: b, change: { id: b.id, kind: "added", after: b, parentId } };
    // State and time belong to the run, never to the agent's proposal; nor may it drop a stop the person asked for.
    const step: PlanStep = reworded(a, b) ? { ...a, title: b.title, detail: b.detail, askFirst: a.askFirst || b.askFirst } : a;
    const steps = a.steps?.length || b.steps?.length ? comparePlans(a.steps ?? [], b.steps ?? [], a.id) : undefined;
    if (hasStarted(a)) return { step: a, steps };
    const moved = still.has(b.id) ? {} : { from: keptBefore.indexOf(b.id) + 1, to: keptAfter.indexOf(b.id) + 1 };
    const kind = reworded(a, b) ? "reworded" : "from" in moved ? "moved" : null;
    return { step, steps, change: kind ? { id: b.id, kind, before: a, after: step, parentId, ...moved } : undefined };
  });
  for (const a of before) {
    if (fresh.has(a.id)) continue;
    // A step that has begun stays, whatever the new version says.
    const row: PlanRow = hasStarted(a) ? { step: a, steps: a.steps?.map((step) => ({ step })) } : { step: a, change: { id: a.id, kind: "dropped", before: a, parentId } };
    rows.splice(placeBack(rows, (r) => r.step.id, a.id, before), 0, row);
  }
  return rows;
}

/** Every change in reading order, sub-steps after their step. */
export const changesIn = (rows: PlanRow[]): PlanChange[] => rows.flatMap((r) => [...(r.change ? [r.change] : []), ...(r.steps ? changesIn(r.steps) : [])]);

/** The plan with only the accepted changes made. Steps whose change was turned down stay as and where they were. */
export function applyChanges(before: PlanStep[], after: PlanStep[], accepted: ReadonlySet<string>): PlanStep[] {
  const build = (rows: PlanRow[], was: PlanStep[]): PlanStep[] => {
    const out: PlanStep[] = [];
    const back: PlanStep[] = [];
    for (const { step, change, steps } of rows) {
      const yes = change && accepted.has(change.id);
      if (change?.kind === "added") {
        if (yes) out.push(step);
        continue;
      }
      if (change?.kind === "dropped") {
        if (!yes) out.push(step);
        continue;
      }
      const old = was.find((s) => s.id === step.id) ?? step;
      const kept: PlanStep = { ...(change && !yes ? old : step), ...(steps ? { steps: build(steps, old.steps ?? []) } : {}) };
      if (change?.from !== undefined && !yes) back.push(kept);
      else out.push(kept);
    }
    for (const s of back.sort((a, b) => was.findIndex((x) => x.id === a.id) - was.findIndex((x) => x.id === b.id))) out.splice(placeBack(out, (x) => x.id, s.id, was), 0, s);
    return out;
  };
  return build(comparePlans(before, after), before);
}

export interface WordPart {
  text: string;
  kind: "same" | "gone" | "new";
}

/** A sentence and its new wording, word by word: what stayed, what went and what is new. */
export function compareWords(before: string, after: string): WordPart[] {
  const a = before.split(/\s+/).filter(Boolean), b = after.split(/\s+/).filter(Boolean);
  const n = a.length, m = b.length;
  const len = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) len[i]![j] = a[i] === b[j] ? len[i + 1]![j + 1]! + 1 : Math.max(len[i + 1]![j]!, len[i]![j + 1]!);
  // Mostly different: two whole sentences read better than confetti.
  if (len[0]![0]! < Math.max(n, m) * 0.4) return [...(n ? [{ text: a.join(" "), kind: "gone" as const }] : []), ...(m ? [{ text: b.join(" "), kind: "new" as const }] : [])];
  const out: WordPart[] = [];
  const add = (kind: WordPart["kind"], word: string) => {
    const last = out[out.length - 1];
    if (last?.kind === kind) last.text += ` ${word}`;
    else out.push({ text: word, kind });
  };
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) add("same", a[i++]!), j++;
    else if (i < n && (j >= m || len[i + 1]![j]! >= len[i]![j + 1]!)) add("gone", a[i++]!);
    else add("new", b[j++]!);
  }
  return out;
}

/** "1 added, 2 dropped": the changes counted by kind, in words. */
export function countChanges(changes: PlanChange[]): string {
  return (["added", "dropped", "reworded", "moved"] as const)
    .map((k) => [changes.filter((c) => c.kind === k).length, k] as const)
    .filter(([n]) => n)
    .map(([n, k]) => `${n} ${k}`)
    .join(", ");
}
