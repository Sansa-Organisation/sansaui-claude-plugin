"use client";

/** Times, chapters and keys of something that plays. No DOM, so the tests can import it. */

export interface Chapter {
  /** Seconds from the start. */
  at: number;
  title: string;
}

export const within = (t: number, length: number) => Math.max(0, Math.min(length > 0 && Number.isFinite(length) ? length : 0, Number.isFinite(t) ? t : 0));

/** 72 is "1:12" and 3672 is "1:01:12". With `tenths`, 4.26 is "0:04.2". It never rounds up to a moment that hasn't come. */
export function timecode(seconds: number, tenths = false): string {
  const tick = Math.max(0, Math.floor((Number.isFinite(seconds) ? seconds : 0) * 10 + 1e-6)), s = Math.floor(tick / 10), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, two = (n: number) => String(n).padStart(2, "0");
  return `${h ? `${h}:${two(m)}` : m}:${two(s % 60)}${tenths ? `.${tick % 10}` : ""}`;
}

/** "1 minute 12 seconds", for screen readers: a timecode is read out as a time of day. */
export function spokenTime(seconds: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds + 1e-6 : 0)), parts: string[] = [];
  for (const [n, word] of [[Math.floor(s / 3600), "hour"], [Math.floor(s / 60) % 60, "minute"], [s % 60, "second"]] as const) if (n || (word === "second" && !parts.length)) parts.push(`${n} ${word}${n === 1 ? "" : "s"}`);
  return parts.join(" ");
}

export interface Span {
  from: number;
  to: number;
  title?: string;
}

/** The whole length cut into chapters, in order. What comes before the first chapter is a part without a title. */
export function spans(chapters: Chapter[] | undefined, length: number): Span[] {
  if (!(length > 0) || !Number.isFinite(length)) return [];
  const marks = (chapters ?? []).filter((c) => c.at >= 0 && c.at < length).sort((a, b) => a.at - b.at);
  const out: Span[] = marks.map((c, i) => ({ from: c.at, to: marks[i + 1]?.at ?? length, title: c.title })).filter((s) => s.to > s.from);
  if (!out.length) return [{ from: 0, to: length }];
  return out[0]!.from > 0 ? [{ from: 0, to: out[0]!.from }, ...out] : out;
}

/** The part that `t` falls in. The end of the film belongs to the last part. */
export const spanAt = (list: Span[], t: number): Span | undefined => list.findLast((s) => s.from <= t + 1e-6);

/** What a key does to something that plays. Seeking follows the timeline, which runs left to right everywhere. */
export type ClipCommand = { do: "toggle" | "mute" | "captions" | "fullscreen" } | { do: "by"; seconds: number } | { do: "to"; share: number } | { do: "volume"; by: number } | { do: "speed"; by: 1 | -1 } | { do: "frame"; by: 1 | -1 };

export function clipCommand(key: string): ClipCommand | null {
  switch (key) {
    case " ": case "k": case "K": return { do: "toggle" };
    case "ArrowLeft": return { do: "by", seconds: -5 };
    case "ArrowRight": return { do: "by", seconds: 5 };
    case "j": case "J": return { do: "by", seconds: -10 };
    case "l": case "L": return { do: "by", seconds: 10 };
    case "ArrowUp": return { do: "volume", by: 0.1 };
    case "ArrowDown": return { do: "volume", by: -0.1 };
    case "Home": return { do: "to", share: 0 };
    case "End": return { do: "to", share: 1 };
    case "m": case "M": return { do: "mute" };
    case "c": case "C": return { do: "captions" };
    case "f": case "F": return { do: "fullscreen" };
    case ",": return { do: "frame", by: -1 };
    case ".": return { do: "frame", by: 1 };
    case "<": return { do: "speed", by: -1 };
    case ">": return { do: "speed", by: 1 };
  }
  return /^[0-9]$/.test(key) ? { do: "to", share: Number(key) / 10 } : null;
}

/** The next speed up or down in the list, staying at its ends. */
export function nextSpeed(speeds: number[], now: number, by: 1 | -1): number {
  const list = [...speeds].sort((a, b) => a - b);
  return (by > 0 ? list.find((s) => s > now + 1e-6) : list.findLast((s) => s < now - 1e-6)) ?? now;
}

/** The words of a caption, without the marks a caption file may hold inside a line: times, voices, italics, and places such as {\an8}. */
export const plainCue = (text: string) => text.replace(/<[^>]*>|\{\\[^}]*\}/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&(?:lrm|rlm);/g, "").replace(/&amp;/g, "&").trim();
