"use client";

/** Where events go: lanes in a month, columns in a day, and the times a group of people share. No React, no DOM. */
import { after, clockChange, DAY_MINUTES, dayOfWall, elapsed, formatDay, formatWall, isDayOnly, minuteOfWall, parseDay, readTime, toInstant, toWall, weekdayOf } from "./schedule-dates";

export interface CalendarEvent {
  /** Unique among the events. */
  id: string;
  /** What it says on the calendar. */
  title: string;
  /**
   * ISO. "2026-12-22" for an all-day event, "2026-12-22T09:30" for a time on the calendar's own clock, or with a Z or
   * an offset for a moment that is shown in the calendar's time zone.
   */
  start: string;
  /** In the same form as `start`. An all-day event includes this day; a timed one ends at this time. */
  end: string;
  /** Which calendar it is in; its color and label come from there. */
  calendar?: string;
  /** Where it is, shown in lists and read out with it. */
  location?: string;
  /** Whether it takes up your time when looking for a meeting. Default: yes with a time, no all day. */
  busy?: boolean;
  /** Can be opened but not moved, resized, edited or deleted. */
  locked?: boolean;
}

/** An event with its times as numbers. */
export interface PlacedEvent {
  event: CalendarEvent;
  allDay: boolean;
  /** Wall times. An all-day event runs from midnight to midnight. */
  start: number;
  end: number;
  /** The days it touches, both included. */
  first: number;
  last: number;
}

/** Reads an event's dates; null when they are not dates or end before they start. */
export function placeEvent(event: CalendarEvent, zone: string): PlacedEvent | null {
  if (isDayOnly(event.start)) {
    const first = parseDay(event.start), last = parseDay(event.end) ?? first;
    if (first === null || last === null || last < first) return null;
    return { event, allDay: true, start: first * DAY_MINUTES, end: (last + 1) * DAY_MINUTES, first, last };
  }
  const start = readTime(event.start, zone), end = readTime(event.end, zone);
  if (!start || !end || end.wall < start.wall) return null;
  return { event, allDay: false, start: start.wall, end: end.wall, first: dayOfWall(start.wall), last: Math.max(dayOfWall(start.wall), dayOfWall(end.wall - 1)) };
}

/** The event with new times, written the way its own were: a date, a clock time or a moment in UTC. */
export function writeEvent(placed: PlacedEvent, start: number, end: number, zone: string): CalendarEvent {
  const { event, allDay } = placed;
  if (allDay) return { ...event, start: formatDay(dayOfWall(start)), end: formatDay(dayOfWall(end) - 1) };
  const write = (iso: string, wall: number) => (readTime(iso, zone)?.fixed ? new Date(toInstant(wall, zone)).toISOString() : formatWall(wall));
  return { ...event, start: write(event.start, start), end: write(event.end, end) };
}

/** A start pushed out of an hour the clocks skip, to the first minute that exists. */
export function realStart(wall: number, zone: string): number {
  const change = clockChange(dayOfWall(wall), zone);
  const m = minuteOfWall(wall);
  return change?.kind === "forward" && m >= change.from && m < change.to ? wall + change.to - m : wall;
}

/**
 * An event started somewhere else. A meeting keeps its real length, so an hour stays an hour on a day the clocks
 * change; an all-day event keeps its number of days.
 */
export function moveEvent(placed: PlacedEvent, start: number, zone: string): PlacedEvent {
  if (placed.allDay) {
    const by = dayOfWall(start) - placed.first;
    return { ...placed, start: placed.start + by * DAY_MINUTES, end: placed.end + by * DAY_MINUTES, first: placed.first + by, last: placed.last + by };
  }
  const from = realStart(start, zone);
  const length = placed.end - placed.start;
  const real = after(from, elapsed(placed.start, placed.end, zone), zone);
  // Inside an hour that comes twice the clock can read earlier at the end; there the clock's length is kept.
  const end = real > from || length === 0 ? real : from + length;
  return { ...placed, start: from, end, first: dayOfWall(from), last: Math.max(dayOfWall(from), dayOfWall(end - 1)) };
}

/** An event with another end, at least `least` minutes (or one day) after its start. */
export function resizeEvent(placed: PlacedEvent, end: number, least: number): PlacedEvent {
  const to = Math.max(end, placed.start + (placed.allDay ? DAY_MINUTES : least));
  return { ...placed, end: to, last: Math.max(placed.first, dayOfWall(to - 1)) };
}

/** Earliest first; of two that start together the longer one, then all-day before timed, then by title. */
export const inOrder = (a: PlacedEvent, b: PlacedEvent): number =>
  a.first - b.first || (b.last - b.first) - (a.last - a.first) || Number(b.allDay) - Number(a.allDay) || a.start - b.start || b.end - a.end || a.event.title.localeCompare(b.event.title) || (a.event.id < b.event.id ? -1 : 1);

/* ------------------------------------------------------------ a row of days -------------------------------------- */

export interface RowSegment {
  placed: PlacedEvent;
  /** First column and number of columns in this row. */
  column: number;
  span: number;
  /** Its line in the row, kept on every day it covers. */
  lane: number;
  /** The event started or goes on outside this row. */
  before: boolean;
  after: boolean;
}

/** Events across a row of days, each on the first line free on all of its days, so a bar never changes line midway. `lead` goes first. */
export function rowLanes(events: PlacedEvent[], firstDay: number, days = 7, lead?: string): RowSegment[] {
  const busyUntil: number[][] = [];
  return events
    .filter((e) => e.first < firstDay + days && e.last >= firstDay)
    .sort((a, b) => Number(b.event.id === lead) - Number(a.event.id === lead) || inOrder(a, b))
    .map((placed) => {
      const column = Math.max(0, placed.first - firstDay), end = Math.min(days - 1, placed.last - firstDay);
      let lane = 0;
      const taken = (l: number) => (busyUntil[l] ?? []).some((c) => c >= column && c <= end);
      while (taken(lane)) lane++;
      const line = (busyUntil[lane] ??= []);
      for (let c = column; c <= end; c++) line.push(c);
      return { placed, column, span: end - column + 1, lane, before: placed.first < firstDay, after: placed.last >= firstDay + days };
    });
}

/**
 * Which segments show when only `lines` fit, and how many each day leaves out. The last line of a day that is too
 * full is kept for "+3 more", so nothing is ever drawn under it.
 */
export function fitLanes(segments: RowSegment[], lines: number, days = 7): { shown: RowSegment[]; more: number[] } {
  const covers = (s: RowSegment, c: number) => c >= s.column && c < s.column + s.span;
  const full = Array.from({ length: days }, (_, c) => segments.some((s) => s.lane >= lines && covers(s, c)));
  const shown = segments.filter((s) => s.lane < lines - 1 || (s.lane === lines - 1 && !full.some((f, c) => f && covers(s, c))));
  const kept = new Set(shown);
  return { shown, more: full.map((_, c) => segments.filter((s) => covers(s, c) && !kept.has(s)).length) };
}

/* ------------------------------------------------------------ a day of hours ------------------------------------- */

/** A stretch of an event on one day, in minutes since midnight. */
export interface DayPiece {
  placed: PlacedEvent;
  start: number;
  end: number;
  before: boolean;
  after: boolean;
}

/** Whether an event belongs in the row above the hours: all-day ones, and those a full day or longer. */
export const isLong = (e: PlacedEvent): boolean => e.allDay || e.end - e.start >= DAY_MINUTES;

/** The parts of timed events that fall on a day; one that runs past midnight has a part on each side. */
export function dayPieces(events: PlacedEvent[], day: number): DayPiece[] {
  const from = day * DAY_MINUTES, to = from + DAY_MINUTES;
  return events
    .filter((e) => !isLong(e) && e.start < to && (e.end > from || (e.start === e.end && e.start >= from)))
    .map((placed) => ({ placed, start: Math.max(0, placed.start - from), end: Math.min(DAY_MINUTES, placed.end - from), before: placed.start < from, after: placed.end > to }));
}

export interface BesidePiece extends DayPiece {
  /** Its column, how many the group has and how many of them it fills. */
  column: number;
  columns: number;
  span: number;
}

/**
 * Overlapping events side by side. Events that touch in a chain share a set of columns; each takes the first column
 * free at its start, then widens over the columns to its end side that stay free for as long as it lasts. `least` is
 * the shortest an event is drawn, so two short ones that would cover each other on screen also sit side by side.
 */
export function sideBySide(pieces: DayPiece[], least = 0): BesidePiece[] {
  const drawnEnd = (p: DayPiece) => Math.max(p.end, p.start + least);
  const sorted = [...pieces].sort((a, b) => a.start - b.start || drawnEnd(b) - drawnEnd(a) || inOrder(a.placed, b.placed));
  const out: BesidePiece[] = [];
  let group: BesidePiece[] = [], groupEnd = -1;
  const close = () => {
    const columns = Math.max(0, ...group.map((p) => p.column + 1));
    for (const p of group) {
      p.columns = columns;
      const rivals = group.filter((q) => q !== p && q.start < drawnEnd(p) && drawnEnd(q) > p.start);
      while (p.column + p.span < columns && !rivals.some((q) => q.column === p.column + p.span)) p.span++;
    }
    group = [];
  };
  for (const piece of sorted) {
    if (piece.start >= groupEnd) {
      close();
      groupEnd = -1;
    }
    let column = 0;
    while (group.some((q) => q.column === column && drawnEnd(q) > piece.start)) column++;
    const placed = { ...piece, column, columns: 1, span: 1 };
    group.push(placed);
    out.push(placed);
    groupEnd = Math.max(groupEnd, drawnEnd(piece));
  }
  close();
  return out;
}

/* ------------------------------------------------------------ find a time ---------------------------------------- */

export interface CalendarPerson {
  /** Unique among the people. */
  id: string;
  /** Full name; the first word is used where space is short. */
  name: string;
  /** When they can't meet. ISO, read like an event's times. */
  busy: { start: string; end: string }[];
  /** Their own time zone. Their working hours are kept in it. Default: the calendar's. */
  timeZone?: string;
  /** Hours they take meetings, on their own clock. Default 9 to 17. */
  hours?: [number, number];
}

/** Wall times, from and up to. */
export type Interval = [number, number];

const merge = (list: Interval[]): Interval[] => {
  const out: Interval[] = [];
  for (const [a, b] of [...list].sort((x, y) => x[0] - y[0])) {
    const last = out.at(-1);
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
};

/** What is left of some intervals once others are taken out. */
export function subtract(from: Interval[], taken: Interval[]): Interval[] {
  let left = merge(from);
  for (const [a, b] of merge(taken)) left = left.flatMap(([x, y]): Interval[] => (b <= x || a >= y ? [[x, y]] : ([[x, a], [b, y]] as Interval[]).filter(([p, q]) => q > p)));
  return left;
}

/** The stretches every list has. */
export function common(lists: Interval[][]): Interval[] {
  if (!lists.length) return [];
  return lists.reduce((acc, list) => acc.flatMap(([a, b]) => list.map(([c, d]): Interval => [Math.max(a, c), Math.min(b, d)]).filter(([x, y]) => y > x)));
}

/** When a person can meet over some days: their working hours on their workdays, less what they are busy with. */
export function openTimes(person: CalendarPerson, firstDay: number, days: number, zone: string, workdays: number[] = [1, 2, 3, 4, 5]): Interval[] {
  const own = person.timeZone ?? zone;
  const [open, close] = person.hours ?? [9, 17];
  const hours: Interval[] = [];
  // Their Tuesday can start on the calendar's Monday, so the days on either side count too.
  for (let day = firstDay - 1; day <= firstDay + days; day++) {
    if (!workdays.includes(weekdayOf(day))) continue;
    hours.push([toWall(toInstant(day * DAY_MINUTES + open * 60, own), zone), toWall(toInstant(day * DAY_MINUTES + close * 60, own), zone)]);
  }
  const taken = person.busy.flatMap((b): Interval[] => {
    const p = placeEvent({ id: "", title: "", ...b }, zone);
    return p ? [[p.start, p.end]] : [];
  });
  return subtract(common([hours, [[firstDay * DAY_MINUTES, (firstDay + days) * DAY_MINUTES]]]), taken);
}

export interface MeetingSlot {
  start: number;
  end: number;
  /** Ids of the people who can't be there; empty when everyone can. */
  missing: string[];
}

export interface SharedTimes {
  /** Stretches long enough to meet in, when everyone is free. */
  free: Interval[];
  /** The best times, the earliest first. */
  slots: MeetingSlot[];
}

/**
 * When a group can meet. Every free stretch offers its first time on the half hour, so the list spreads over the week
 * before it repeats a stretch. With no time that suits everyone it offers those that leave out the fewest people.
 */
export function findTimes(people: { id: string; open: Interval[] }[], length: number, options: { from?: number; limit?: number; step?: number } = {}): SharedTimes {
  const { from = -Infinity, limit = 5, step = 30 } = options;
  if (!people.length || length <= 0) return { free: [], slots: [] };
  const later = (list: Interval[]) => merge(list).map(([a, b]): Interval => [Math.max(a, from), b]).filter(([a, b]) => b - a >= length);
  const up = (v: number) => Math.ceil(v / step) * step;
  const free = later(common(people.map((p) => merge(p.open))));
  const starts = free.map(([a, b]) => {
    const list: number[] = [];
    // A stretch too short to start on the half hour still counts, from its own start.
    for (let s = up(a); s + length <= b; s += Math.max(step, length)) list.push(s);
    return list.length ? list : [a];
  });
  const picked: number[] = [];
  for (let round = 0; picked.length < limit && starts.some((l) => l.length > round); round++) for (const l of starts) if (l[round] !== undefined && picked.length < limit) picked.push(l[round]!);
  if (picked.length) return { free, slots: picked.sort((a, b) => a - b).map((start) => ({ start, end: start + length, missing: [] })) };

  // No time suits everyone: try every half hour someone is free and keep the ones that miss the fewest.
  const tries = new Map<number, string[]>();
  for (const p of people) {
    for (const [a, b] of later(p.open)) {
      for (let s = up(a); s + length <= b; s += step) tries.set(s, tries.get(s) ?? people.filter((q) => !q.open.some(([x, y]) => x <= s && y >= s + length)).map((q) => q.id));
    }
  }
  const fewest = Math.min(...[...tries.values()].map((m) => m.length));
  const slots: MeetingSlot[] = [];
  for (const [start, missing] of [...tries].sort((a, b) => a[0] - b[0])) {
    if (missing.length !== fewest || fewest >= people.length || slots.length >= limit) continue;
    // One offer per stretch: the next must not touch the last.
    if (slots.length && start < slots.at(-1)!.end + 60) continue;
    slots.push({ start, end: start + length, missing });
  }
  return { free: [], slots };
}
