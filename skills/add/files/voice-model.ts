"use client";

/* Sound levels as numbers: peaks for a waveform, times on a clock, and the marks of the live view. No DOM and no
   audio here, so it all runs in a test. */

/** A finished recording. */
export interface VoiceRecording {
  /** Loudness over time, evenly spaced, each 0 to 1. */
  peaks: number[];
  durationMs: number;
  /** The sound itself, when there is any. */
  blob?: Blob;
}

/** Squeezes or stretches levels into `count` bars, each the loudest moment it covers, so a short word is never lost. */
export function toBars(levels: ArrayLike<number>, count: number): number[] {
  const n = levels.length;
  if (count <= 0) return [];
  if (!n) return new Array<number>(count).fill(0);
  return Array.from({ length: count }, (_, i) => {
    const from = Math.floor((i * n) / count), to = Math.max(from + 1, Math.floor(((i + 1) * n) / count));
    let top = 0;
    for (let k = from; k < to; k++) top = Math.max(top, levels[Math.min(n - 1, k)]!);
    return Math.max(0, Math.min(1, top));
  });
}

/** Loudness of one stretch of samples (-1 to 1) as 0 to 1. Ears hear ratios, so it follows decibels: -50 dB is silence. */
export function loudness(samples: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i]! * samples[i]!;
  const rms = Math.sqrt(sum / Math.max(1, samples.length));
  return rms <= 0 ? 0 : Math.max(0, Math.min(1, (20 * Math.log10(rms) + 50) / 42));
}

/** 0:07 and 12:05 on screen; "7 seconds" and "12 minutes 5 seconds" read aloud. */
export function voiceTime(ms: number): { short: string; long: string } {
  const t = Math.max(0, Math.floor(ms / 1000)), m = Math.floor(t / 60), s = t % 60;
  const words = [m ? `${m} ${m === 1 ? "minute" : "minutes"}` : "", s || !m ? `${s} ${s === 1 ? "second" : "seconds"}` : ""];
  return { short: `${m}:${String(s).padStart(2, "0")}`, long: words.filter(Boolean).join(" ") };
}

/** Speech-like levels made from a number: words, short gaps and longer breaths. For previews without a microphone. */
export function sampleLevels(count: number, seed = 1): number[] {
  let s = seed >>> 0;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const out: number[] = [];
  while (out.length < count) {
    const words = 3 + Math.floor(rand() * 5);
    for (let w = 0; w < words; w++) {
      const len = 4 + Math.floor(rand() * 9), loud = 0.45 + rand() * 0.5;
      for (let i = 0; i < len; i++) out.push(Math.max(0.05, loud * Math.sin(((i + 0.6) / (len + 0.4)) * Math.PI) ** 0.7 * (0.65 + rand() * 0.35)));
      for (let i = 0; i < 1 + rand() * 2; i++) out.push(0.04 + rand() * 0.05);
    }
    for (let i = 0; i < 5 + rand() * 8; i++) out.push(0.02 + rand() * 0.03);
  }
  return out.slice(0, count);
}

/** Who is doing what in a spoken conversation. */
export type VoiceState = "listening" | "thinking" | "speaking" | "muted";

/** One mark of the live view: a short line at a place, with a length and a turn, in units of the view's height. */
export interface VoiceMark {
  x: number;
  y: number;
  /** Degrees; 0 stands upright. */
  turn: number;
  length: number;
}

/**
 * Where each mark stands for a state. The same marks draw all four: listening is an open bowl whose marks reach in as
 * you speak, thinking a closed ring with a gap that travels, speaking a line of upright marks as tall as the voice,
 * and muted the same line lying flat and broken in the middle.
 */
export function voiceMarks(state: VoiceState, count: number, levels: ArrayLike<number>, time: number): VoiceMark[] {
  const level = (i: number) => levels[Math.min(levels.length - 1, Math.max(0, i))] ?? 0;
  const half = (count - 1) / 2;
  return Array.from({ length: count }, (_, i) => {
    const u = count > 1 ? i / (count - 1) : 0.5;
    if (state === "listening") {
      // The newest sound comes in at the bottom of the bowl and runs up both sides.
      const l = level(Math.round((Math.abs(i - half) / Math.max(1, half)) * (levels.length - 1)));
      const length = 0.06 + l * 0.2, r = 0.42 - length / 2;
      const angle = (200 - 220 * u) * (Math.PI / 180);
      return { x: Math.cos(angle) * r, y: Math.sin(angle) * r, turn: (angle * 180) / Math.PI - 90, length };
    }
    if (state === "thinking") {
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      const lead = (((i / count - time / 1600) % 1) + 1) % 1;
      return { x: Math.cos(angle) * 0.2, y: Math.sin(angle) * 0.2, turn: (angle * 180) / Math.PI - 90, length: 0.035 + 0.13 * lead ** 3 };
    }
    const x = (u - 0.5) * 1.7;
    if (state === "speaking") {
      const edge = Math.abs(i - half) / Math.max(1, half);
      const l = level(Math.round(edge * (levels.length - 1)));
      return { x, y: 0, turn: 0, length: 0.05 + l * 0.72 * (1 - edge ** 2 * 0.75) };
    }
    // Muted: lying down, with a gap in the middle.
    const side = i < count / 2 ? -1 : 1;
    return { x: x * 0.86 + side * 0.12, y: 0, turn: 90, length: 0.022 };
  });
}

/** Turns the short way round, so a mark never spins past half a circle; a line looks the same upside down. */
export function turnTo(from: number, to: number): number {
  const d = ((((to - from) % 180) + 270) % 180) - 90;
  return from + d;
}

/** Why there is no sound to record. */
export type VoiceProblem = "denied" | "missing" | "busy" | "unsupported";

/** Sorts what a browser throws when it cannot open a microphone into the four things a person can do something about. */
export function voiceProblem(error: unknown): VoiceProblem {
  const name = (error as { name?: string } | null)?.name;
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "missing";
  if (name === "NotReadableError" || name === "AbortError") return "busy";
  return "unsupported";
}

/** The end of a caption, cut at a word, so the newest words are always the ones on screen. */
export function captionTail(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(t.length - max);
  const at = cut.indexOf(" ");
  return `… ${at >= 0 && at < max / 2 ? cut.slice(at + 1) : cut}`;
}
