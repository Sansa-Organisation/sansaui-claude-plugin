"use client";

/** 840 ms, 1.2 s, 2 min 5 s: short, and the same words read aloud. */
export function formatDuration(ms: number): { short: string; long: string } {
  // Round first, then choose the unit: 59.7 s is 1 min, never "60 s".
  if (Math.round(ms) < 1000) return { short: `${Math.round(ms)} ms`, long: `${Math.round(ms)} milliseconds` };
  const s = Math.round(ms / 1000);
  if (s < 60) {
    const n = s < 10 ? Math.round(ms / 100) / 10 : s;
    return { short: `${n} s`, long: `${n} ${n === 1 ? "second" : "seconds"}` };
  }
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return { short: rest ? `${m} min ${rest} s` : `${m} min`, long: `${m} ${m === 1 ? "minute" : "minutes"}${rest ? ` ${rest} ${rest === 1 ? "second" : "seconds"}` : ""}` };
}
