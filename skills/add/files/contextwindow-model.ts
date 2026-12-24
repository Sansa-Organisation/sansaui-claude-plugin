"use client";

/* What sits in a model's working memory, in tokens: sums that always add up, what goes first when room runs out, and a
   map of it in equal cells. Plain functions, no DOM. */

export type ContextKind = "instructions" | "file" | "message" | "tool";

/** The order the kinds are listed and drawn in. */
export const contextKinds: ContextKind[] = ["instructions", "file", "message", "tool"];

/** One thing the model is holding on to. */
export interface ContextItem {
  id: string;
  kind: ContextKind;
  /** What it is: a file name, the first words of a message, a tool call. */
  label: string;
  /** Its size in tokens. */
  tokens: number;
  /** When it came in, as an ISO string. The oldest goes first when room runs out. */
  addedAt?: string;
  /** Kept whatever happens. Instructions are always kept. */
  pinned?: boolean;
  /** Its size once summarized. Leave it out for something that cannot be. */
  summaryTokens?: number;
  /** Already a summary. */
  summarized?: boolean;
}

export interface ContextTotals {
  limit: number;
  used: number;
  /** Never below 0. */
  free: number;
  /** How far past the limit it is. */
  over: number;
  byKind: Record<ContextKind, number>;
}

export function contextTotals(items: ContextItem[], limit: number): ContextTotals {
  const byKind: Record<ContextKind, number> = { instructions: 0, file: 0, message: 0, tool: 0 };
  let used = 0;
  for (const i of items) (byKind[i.kind] += i.tokens), (used += i.tokens);
  return { limit, used, free: Math.max(0, limit - used), over: Math.max(0, used - limit), byKind };
}

/** Instructions and pinned things are never dropped to make room. */
export const isKept = (i: ContextItem) => i.kind === "instructions" || !!i.pinned;

/** What can be dropped, first to go first: the oldest, and among equals the largest. */
export function dropOrder(items: ContextItem[]): ContextItem[] {
  const time = (i: ContextItem) => (i.addedAt ? Date.parse(i.addedAt) : 0);
  return items.filter((i) => !isKept(i)).sort((a, b) => time(a) - time(b) || b.tokens - a.tokens);
}

/** What would be dropped to let `incoming` more tokens in, and how much would still be missing after that. */
export function wouldDrop(items: ContextItem[], limit: number, incoming: number): { items: ContextItem[]; freed: number; short: number } {
  let need = contextTotals(items, limit).used + incoming - limit;
  const out: ContextItem[] = [];
  let freed = 0;
  for (const i of dropOrder(items)) {
    if (need <= 0) break;
    out.push(i);
    need -= i.tokens;
    freed += i.tokens;
  }
  return { items: out, freed, short: Math.max(0, need) };
}

const canSummarize = (i: ContextItem) => !i.summarized && i.summaryTokens !== undefined && i.summaryTokens < i.tokens;

/** What an action on some items would free, and which of them it can act on. */
export function wouldFree(items: ContextItem[], ids: ReadonlySet<string>, action: "remove" | "summarize"): { ids: string[]; tokens: number } {
  const on = items.filter((i) => ids.has(i.id) && (action === "remove" ? i.kind !== "instructions" : canSummarize(i)));
  return { ids: on.map((i) => i.id), tokens: on.reduce((n, i) => n + i.tokens - (action === "summarize" ? i.summaryTokens! : 0), 0) };
}

export function applyAction(items: ContextItem[], ids: ReadonlySet<string>, action: "remove" | "summarize"): ContextItem[] {
  const on = new Set(wouldFree(items, ids, action).ids);
  if (action === "remove") return items.filter((i) => !on.has(i.id));
  return items.map((i) => (on.has(i.id) ? { ...i, tokens: i.summaryTokens!, summarized: true } : i));
}

/**
 * Shares `cells` equal cells out between items and free room so they add up to exactly `cells`. Everything that takes
 * up room gets at least one cell, so a small thing never vanishes from the map; the largest give those up.
 */
export function shareCells(sizes: number[], free: number, cells: number): { items: number[]; free: number } {
  const all = [...sizes, free];
  const total = all.reduce((a, b) => a + b, 0);
  if (total <= 0) return { items: sizes.map(() => 0), free: cells };
  const exact = all.map((s) => (s / total) * cells);
  const out = exact.map((e, i) => (all[i]! > 0 ? Math.max(1, Math.floor(e)) : 0));
  let left = cells - out.reduce((a, b) => a + b, 0);
  const byRest = exact.map((e, i) => ({ i, rest: e - Math.floor(e) })).filter(({ i }) => all[i]! > 0).sort((a, b) => b.rest - a.rest);
  for (let k = 0; left > 0; k = (k + 1) % byRest.length) out[byRest[k]!.i]!++, left--;
  while (left < 0) {
    let big = 0;
    out.forEach((n, i) => n > out[big]! && (big = i));
    if (out[big]! <= 1) break;
    out[big]!--, left++;
  }
  return { items: out.slice(0, -1), free: out[out.length - 1]! };
}
