"use client";

export type UptimeImpact = "maintenance" | "degraded" | "partial" | "outage";
/** What a service is doing, best to worst. Planned maintenance ranks below trouble nobody planned. */
export type UptimeState = "operational" | UptimeImpact;

export interface UptimeService {
  id: string;
  name: string;
  /** What it covers, in a few words. */
  note?: string;
  /** The day it started being measured, "2026-10-01"; days before it have no data. */
  since?: string;
}

export interface UptimeUpdate {
  /** ISO date and time. */
  at: string;
  state: "investigating" | "identified" | "monitoring" | "resolved";
  body: string;
}

export interface UptimeIncident {
  id: string;
  title: string;
  impact: UptimeImpact;
  /** Ids of the services it touched. */
  services: string[];
  /** ISO date and time; leave `end` out while it is still going on. */
  start: string;
  end?: string;
  /** Newest first or oldest first; shown newest first. */
  updates: UptimeUpdate[];
}

const DAY = 86_400_000;
const rank: Record<UptimeState, number> = { operational: 0, maintenance: 1, degraded: 2, partial: 3, outage: 4 };
export const worstOf = (states: UptimeState[]): UptimeState => states.reduce((a, b) => (rank[b] > rank[a] ? b : a), "operational");

/** How much of the time counts as down: all of an outage, half of a partial one, none of a slow or planned hour. */
export const downShare: Record<UptimeState, number> = { operational: 0, maintenance: 0, degraded: 0, partial: 0.5, outage: 1 };

export interface UptimeDay {
  /** "2026-12-21", in UTC. */
  date: string;
  state: UptimeState | "none";
  /** Milliseconds counted as down. */
  down: number;
  /** Milliseconds measured: a whole day, or the part of today that has passed. */
  measured: number;
  /** Ids of the incidents that touched it. */
  incidents: string[];
}

const touches = (i: UptimeIncident, service: string, from: number, to: number) => i.services.includes(service) && Date.parse(i.start) < to && (i.end ? Date.parse(i.end) : Infinity) > from;

/** Time counted as down between two moments. Where incidents overlap, each minute counts once, at its worst. */
export function downTime(incidents: UptimeIncident[], service: string, from: number, to: number): number {
  const mine = incidents.filter((i) => touches(i, service, from, to)).map((i) => ({ a: Math.max(from, Date.parse(i.start)), b: Math.min(to, i.end ? Date.parse(i.end) : to), share: downShare[i.impact] }));
  const cuts = [...new Set(mine.flatMap((m) => [m.a, m.b]))].sort((x, y) => x - y);
  let down = 0;
  for (let k = 1; k < cuts.length; k++) {
    const a = cuts[k - 1]!, b = cuts[k]!;
    down += (b - a) * Math.max(0, ...mine.filter((m) => m.a <= a && m.b >= b).map((m) => m.share));
  }
  return down;
}

/** One entry per UTC day, oldest first, ending today. */
export function uptimeDays(service: UptimeService, incidents: UptimeIncident[], now: number, days = 90): UptimeDay[] {
  const today = Math.floor(now / DAY) * DAY, since = service.since ? Date.parse(`${service.since}T00:00:00Z`) : -Infinity;
  return Array.from({ length: days }, (_, k) => {
    const from = today - (days - 1 - k) * DAY, to = Math.min(now, from + DAY), date = new Date(from).toISOString().slice(0, 10);
    if (from < since) return { date, state: "none" as const, down: 0, measured: 0, incidents: [] };
    const mine = incidents.filter((i) => touches(i, service.id, from, to));
    return { date, state: worstOf(mine.map((i) => i.impact)), down: downTime(incidents, service.id, from, to), measured: to - from, incidents: mine.map((i) => i.id) };
  });
}

/** The share of measured time a service was up, in percent; null before there is any. */
export function uptimePercent(days: UptimeDay[]): number | null {
  const measured = days.reduce((s, d) => s + d.measured, 0);
  return measured ? 100 * (1 - days.reduce((s, d) => s + d.down, 0) / measured) : null;
}
/** Cut, never rounded, to two decimals: a service that was down at all never reads 100%. */
export const cutPercent = (v: number) => Math.floor(v * 100 + 1e-7) / 100;

export const stateNow = (service: string, incidents: UptimeIncident[], now: number): UptimeState => worstOf(incidents.filter((i) => touches(i, service, now, now + 1)).map((i) => i.impact));

const and = (names: string[]) => (names.length < 3 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/** One sentence for the whole page, led by the worst thing going on right now. */
export function overallSentence(services: { name: string; state: UptimeState }[]): { state: UptimeState; title: string; more: string | null } {
  const state = worstOf(services.map((s) => s.state));
  if (state === "operational") return { state, title: "All services are running", more: null };
  const at = services.filter((s) => s.state === state).map((s) => s.name), other = services.filter((s) => s.state !== state && s.state !== "operational");
  const many = at.length > 1, everyone = at.length === services.length && many;
  const who = everyone ? "All services" : at.length > 3 ? `${at.length} services` : and(at);
  const what = { outage: many ? "are down" : "is down", partial: many ? "are down for some people" : "is down for some people", degraded: many ? "are slower than usual" : "is slower than usual", maintenance: many ? "are under planned maintenance" : "is under planned maintenance" }[state];
  const running = services.length - at.length - other.length;
  const words: Record<UptimeImpact, string> = { outage: "down", partial: "down for some", degraded: "slow", maintenance: "in maintenance" };
  const more = [...other.map((s) => `${s.name} is ${words[s.state as UptimeImpact]}`), ...(running ? [`${running === 1 ? "1 other service is" : `${running} other services are`} running`] : [])];
  return { state, title: `${who} ${what}`, more: more.length ? `${more.join(". ")}.` : null };
}
