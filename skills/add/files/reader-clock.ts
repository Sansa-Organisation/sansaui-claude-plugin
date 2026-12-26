"use client";

import { type CSSProperties, useSyncExternalStore } from "react";
import { dateToDay, parseDay } from "./schedule-dates";

const never = () => () => {};

/**
 * False on the server and while React takes over a page made there, true from then on. A server doesn't know the
 * reader's time zone, and a stored page doesn't know what time it is by now, so nothing may be said from the clock before.
 */
export const useReaderClock = () => useSyncExternalStore(never, () => true, () => false);

/** Keeps its room, but says nothing yet. */
export const unsaid: CSSProperties = { visibility: "hidden" };

/**
 * The day to count from: the one given, or the reader's own. Until that is known it is the last of `days`, the same on
 * the server and in the browser, and `known` is false.
 */
export function useToday(given: string | undefined, days: () => (string | null | undefined)[]): { today: number; known: boolean } {
  const own = useSyncExternalStore(never, () => dateToDay(new Date()), () => null), set = given === undefined ? null : parseDay(given), today = set ?? own;
  if (today !== null) return { today, known: true };
  return { today: days().reduce((last, d) => Math.max(last, (d && parseDay(d)) || 0), 0), known: false };
}
