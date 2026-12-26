"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { dayOfWall, formatDay, localZone, toWall } from "./schedule-dates";

const never = () => () => {};

export interface PageClock {
  /** Milliseconds since 1970. */
  now: number;
  /** The time zone to write times in: the reader's own. */
  zone: string;
  /** Put this on the piece's outer element: `<section {...mark}>`. The browser finds the server's moment there. */
  mark: { "data-moment"?: string };
  /** Reads the clock again, for a piece that keeps its own beat. */
  move: () => void;
}

/** What the server left in the page for this piece. Pages with several React roots can use an id twice; one with a moment is wanted then. */
function left(id: string, own: boolean): { at: number; zone: string } | null {
  for (const el of document.querySelectorAll(`[data-moment^="${id} "]`)) {
    const [, at, zone] = el.getAttribute("data-moment")!.split(" ");
    if (zone && (Number(at) || !own)) return { at: Number(at), zone };
  }
  return null;
}

/**
 * The time, for a piece that may be drawn on a server. The server's clock and time zone are not the reader's, and a stored
 * page can be days old, so the browser first draws with the server's own, which matches, and then moves to the reader's.
 * `fixed` is a moment the app gives instead. With `every` it moves on, while `running`.
 */
export function usePageClock(fixed?: Date | string | number, every?: number, running = true): PageClock {
  const id = useId(), own = fixed === undefined || fixed === "";
  const awake = useSyncExternalStore(never, () => true, () => false);
  const [start] = useState(() => {
    if (awake) return { at: Date.now(), zone: "", kept: false };
    const server = typeof document === "undefined";
    return { ...((!server && left(id, own)) || { at: own ? Date.now() : 0, zone: localZone() }), kept: true };
  });
  const [clock, setClock] = useState(start.at), move = useCallback(() => setClock(Date.now()), []);
  useEffect(() => {
    if (!own || !(running || start.kept)) return;
    setClock(Date.now());
    if (!running || !every) return;
    const t = setInterval(() => setClock(Date.now()), every);
    return () => clearInterval(t);
  }, [own, every, running, start]);
  return { now: own ? clock : new Date(fixed).getTime(), zone: awake ? localZone() : start.zone, move, mark: start.kept ? { "data-moment": `${id} ${start.at} ${start.zone}` } : {} };
}

/**
 * Calls `follow` with the day before, once `today` is another one, so a calendar that opened on the server's day can go
 * to the reader's. Leave alone what the reader has already turned to.
 */
export function useNewDay<T extends number | string>(today: T, follow: (was: T) => void) {
  const was = useRef(today), run = useRef(follow);
  run.current = follow;
  useLayoutEffect(() => {
    if (was.current === today) return;
    const before = was.current;
    was.current = today;
    run.current(before);
  }, [today]);
}

/** The calendar day of a moment in a time zone, as "2026-12-23". */
export const dayIn = (at: Date | string | number, zone: string): string => formatDay(dayOfWall(toWall(new Date(at).getTime(), zone)));
