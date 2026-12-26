"use client";

/**
 * Days and clock times for the calendars and the project timeline, as plain numbers so no arithmetic ever crosses a
 * daylight-saving change by accident. Plain functions, no React and no DOM.
 *
 * - A *day* is a whole number: days since January 1, 1970. Adding one is always tomorrow.
 * - A *wall time* is a whole number of minutes on the clock people read: `day * 1440 + minutes since midnight`.
 * - An *instant* is milliseconds since 1970 in UTC, as `Date` keeps it. Only here do time zones matter.
 */

export const DAY_MINUTES = 1440;
const MINUTE = 60_000;
const DAY = 86_400_000;

const pad = (n: number, width = 2) => String(n).padStart(width, "0");

/** "2026-12-22" to a day; null for anything that isn't a real date. A time after the date is ignored. */
export function parseDay(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  const at = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return formatDay(at / DAY) === m[0] ? at / DAY : null;
}

/** A day back to "2026-12-22". */
export function formatDay(day: number): string {
  const d = new Date(day * DAY);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** A day as the local midnight `Date` that dates.ts and the pickers work with, and back. */
export function dayToDate(day: number): Date {
  const d = new Date(day * DAY);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}
export const dateToDay = (d: Date): number => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY;

/** 0 for Sunday through 6 for Saturday. */
export const weekdayOf = (day: number): number => (((day + 4) % 7) + 7) % 7;
/** The first day of the week a day is in. */
export const weekOf = (day: number, weekStart: number): number => day - ((weekdayOf(day) - weekStart + 7) % 7);

export const dayOfWall = (wall: number): number => Math.floor(wall / DAY_MINUTES);
export const minuteOfWall = (wall: number): number => wall - dayOfWall(wall) * DAY_MINUTES;
export const snapTo = (value: number, step: number): number => Math.round(value / step) * step;

/** "2026-12-22T09:30" from a wall time. */
export const formatWall = (wall: number): string => {
  const m = minuteOfWall(wall);
  return `${formatDay(dayOfWall(wall))}T${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};

/* ------------------------------------------------------------ time zones ----------------------------------------- */

const clocks = new Map<string, Intl.DateTimeFormat>();
/** The zone the page runs in, used when a calendar is given none. */
export const localZone = (): string => new Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

/** Minutes a zone is ahead of UTC at an instant. */
export function offsetAt(instant: number, zone: string): number {
  let f = clocks.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
    clocks.set(zone, f);
  }
  const p: Record<string, number> = {};
  for (const part of f.formatToParts(instant)) if (part.type !== "literal") p[part.type] = Number(part.value);
  const read = Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!);
  return Math.round((read - Math.floor(instant / 1000) * 1000) / MINUTE);
}

export const toWall = (instant: number, zone: string): number => Math.floor(instant / MINUTE) + offsetAt(instant, zone);

/**
 * The instant a clock shows a wall time. A time the clocks skip counts on from before the change, so 2:30 on a day
 * that goes from 2:00 to 3:00 is 3:30; a time that comes twice is the first one.
 */
export function toInstant(wall: number, zone: string): number {
  const asUtc = wall * MINUTE;
  const before = offsetAt(asUtc - DAY, zone), after = offsetAt(asUtc + DAY, zone);
  const first = asUtc - before * MINUTE;
  if (before === after || offsetAt(first, zone) === before) return first;
  const second = asUtc - after * MINUTE;
  return offsetAt(second, zone) === after ? second : first;
}

/** Real minutes between two wall times: an hour less or more than the clock says across a daylight-saving change. */
export const elapsed = (start: number, end: number, zone: string): number => Math.round((toInstant(end, zone) - toInstant(start, zone)) / MINUTE);

/** The wall time a number of real minutes after another. */
export const after = (start: number, minutes: number, zone: string): number => toWall(toInstant(start, zone) + minutes * MINUTE, zone);

export interface ClockChange {
  /** "forward": the clock skips these minutes. "back": it shows them twice. */
  kind: "forward" | "back";
  /** Minutes since midnight. */
  from: number;
  to: number;
}

/** What the clocks do on a day in a zone, or null on the ordinary ones. */
export function clockChange(day: number, zone: string): ClockChange | null {
  // A day's first and last minute, wherever they fall; 26 hours covers a day that gained some.
  let lo = toInstant(day * DAY_MINUTES, zone), hi = toInstant((day + 1) * DAY_MINUTES, zone);
  const was = offsetAt(lo, zone), now = offsetAt(hi, zone);
  if (was === now) return null;
  while (hi - lo > MINUTE) {
    const mid = lo + Math.floor((hi - lo) / MINUTE / 2) * MINUTE;
    if (offsetAt(mid, zone) === was) lo = mid;
    else hi = mid;
  }
  const at = hi / MINUTE - day * DAY_MINUTES;
  return now > was ? { kind: "forward", from: at + was, to: at + now } : { kind: "back", from: at + now, to: at + was };
}

/* ------------------------------------------------------------ reading ISO ---------------------------------------- */

export interface ReadTime {
  wall: number;
  /** It carried an offset or a Z, so it is the same moment everywhere. */
  fixed: boolean;
}

/** "2026-12-22T09:30" is that time on the calendar's own clock; with Z or an offset it is a moment, shown in the zone. */
export function readTime(iso: string, zone: string): ReadTime | null {
  const day = parseDay(iso);
  if (day === null) return null;
  const m = /T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/.exec(iso);
  if (!m) return null;
  if (!m[3]) return { wall: day * DAY_MINUTES + Number(m[1]) * 60 + Number(m[2]), fixed: false };
  const at = Date.parse(iso);
  return Number.isNaN(at) ? null : { wall: toWall(at, zone), fixed: true };
}

/** Whether an ISO string is a date with no time: an all-day event. */
export const isDayOnly = (iso: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(iso);

/* ------------------------------------------------------------ writing for people --------------------------------- */

const formats = new Map<string, Intl.DateTimeFormat>();
function format(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale} ${JSON.stringify(options)}`;
  let f = formats.get(key);
  // Days and wall times are written as if they were UTC, so nothing about the page's own zone can shift them.
  if (!f) formats.set(key, (f = new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" })));
  return f;
}

/** Servers and browsers put different spaces around the dash of a span and before "PM", and then a page made on the server doesn't match. */
export const plainSpaces = (text: string): string => text.replace(/[\u2009\u202f]/g, " ");

export const writeDay = (day: number, locale: string, options: Intl.DateTimeFormatOptions): string => format(locale, options).format(day * DAY);
/** "December 21 – 27, 2026": the parts two days share are written once. */
export const writeDays = (from: number, to: number, locale: string, options: Intl.DateTimeFormatOptions): string =>
  from === to ? writeDay(from, locale, options) : plainSpaces(format(locale, options).formatRange(from * DAY, to * DAY));

const clockOptions = (hour12: boolean): Intl.DateTimeFormatOptions => ({ hour: hour12 ? "numeric" : "2-digit", minute: "2-digit", hourCycle: hour12 ? "h12" : "h23" });
export const writeTime = (wall: number, locale: string, hour12: boolean): string => plainSpaces(format(locale, clockOptions(hour12)).format(wall * MINUTE));
/** "9:00 – 10:30 AM", or "09:00 – 10:30". Over midnight both ends are written in full. */
export function writeTimes(start: number, end: number, locale: string, hour12: boolean): string {
  if (dayOfWall(start) !== dayOfWall(end) || end <= start) return `${writeTime(start, locale, hour12)} – ${writeTime(end, locale, hour12)}`;
  return plainSpaces(format(locale, clockOptions(hour12)).formatRange(start * MINUTE, end * MINUTE));
}
/** As short as it can be read: "9 AM", "9:30 AM", "09:00". */
export const writeShortTime = (wall: number, locale: string, hour12: boolean): string =>
  hour12 && minuteOfWall(wall) % 60 === 0 ? format(locale, { hour: "numeric", hourCycle: "h12" }).format(wall * MINUTE) : writeTime(wall, locale, hour12);

/** "45 minutes", "1 hour", "1 hour 30 minutes". */
export function writeLength(minutes: number): string {
  const h = Math.floor(minutes / 60), m = Math.round(minutes % 60);
  const part = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
  return [h && part(h, "hour"), (m || !h) && part(m, "minute")].filter(Boolean).join(" ");
}

/** The city of a zone for a column heading: "America/New_York" is "New York". */
export const zoneCity = (zone: string): string => zone.split("/").at(-1)!.replaceAll("_", " ");

/** The short name of a zone at an instant: "EST", "GMT+9". */
export function zoneName(zone: string, instant: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: "short" }).formatToParts(instant).find((p) => p.type === "timeZoneName")?.value ?? zone;
}
/** How far one zone is ahead of another, in words: "9 hours ahead", "3 hours 30 minutes behind", "the same time". */
export function writeAhead(minutes: number): string {
  return minutes === 0 ? "the same time" : `${writeLength(Math.abs(minutes))} ${minutes > 0 ? "ahead" : "behind"}`;
}
