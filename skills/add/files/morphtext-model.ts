"use client";

/**
 * Which letters two words share, and which digit of a number turns into which. Plain functions, no DOM.
 */

export interface Mark {
  /** The letter, digit, word or space. */
  text: string;
  /** Where it starts in the whole text, in UTF-16 units, for measuring. */
  at: number;
  kind: "letter" | "digit" | "space";
  /** Digits and their separators are known by their place in the number, so 9 becoming 10 keeps the units where they were. */
  place?: string;
  /** 0 to 9, for a digit. */
  value?: number;
}

/** Scripts whose letters join or reorder: cut into letters they would fall apart, so they move word by word. */
const joined = /[\p{Script=Arabic}\p{Script=Syriac}\p{Script=Nko}\p{Script=Mongolian}\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Gurmukhi}\p{Script=Gujarati}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Kannada}\p{Script=Malayalam}\p{Script=Sinhala}\p{Script=Khmer}\p{Script=Myanmar}\p{Script=Tibetan}]/u;
const digit = /^\p{Nd}$/u;

const letters = (s: string): string[] => (typeof Intl !== "undefined" && "Segmenter" in Intl ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s), (x) => x.segment) : Array.from(s));

/** The value of a digit in any script: Unicode keeps each script's ten in a row, starting at its zero. */
export function digitValue(ch: string): number | null {
  if (!digit.test(ch)) return null;
  const code = ch.codePointAt(0)!;
  let first = code;
  while (digit.test(String.fromCodePoint(first - 1))) first--;
  return (code - first) % 10;
}

/** The same script's digit for another value. */
export const digitLike = (ch: string, value: number) => String.fromCodePoint(ch.codePointAt(0)! - (digitValue(ch) ?? 0) + value);

/** Cuts a text into the marks that move on their own. */
export function toMarks(text: string): Mark[] {
  const out: Mark[] = [];
  let number = 0, from = 0;
  const words = (part: string, start: number) => {
    let at = start;
    for (const piece of part.split(/(\s+)/)) {
      if (!piece) continue;
      if (/^\s/.test(piece)) out.push({ text: piece, at, kind: "space" });
      else if (joined.test(piece)) out.push({ text: piece, at, kind: "letter" });
      else {
        let x = at;
        for (const g of letters(piece)) {
          out.push({ text: g, at: x, kind: "letter" });
          x += g.length;
        }
      }
      at += piece.length;
    }
  };
  for (const m of text.matchAll(/\p{Nd}(?:[\p{Nd}.,'’\u00a0\u202f\u066b\u066c]*\p{Nd})?/gu)) {
    words(text.slice(from, m.index), from);
    from = m.index + m[0].length;
    const chars = Array.from(m[0]);
    // The last separator is the decimal one, unless exactly three digits follow it or it appears twice.
    const seps = chars.map((c, i) => (digit.test(c) ? -1 : i)).filter((i) => i >= 0);
    const last = seps[seps.length - 1];
    const point = last !== undefined && chars.length - 1 - last !== 3 && !seps.slice(0, -1).some((i) => chars[i] === chars[last]) ? last : chars.length;
    const whole = chars.slice(0, point).filter((c) => digit.test(c)).length;
    let at = m.index, seen = 0;
    chars.forEach((c, i) => {
      const value = digitValue(c), place = i < point ? whole - seen - 1 : point - i;
      if (value === null) out.push({ text: c, at, kind: "letter", place: i === point ? `${number}.` : `${number},${whole - seen}` });
      else {
        out.push({ text: c, at, kind: "digit", value, place: `${number}:${place}` });
        seen++;
      }
      at += c.length;
    });
    number++;
  }
  words(text.slice(from), from);
  return out;
}

/** The numbers in a text, to tell which way each one went. */
export function readNumbers(marks: Mark[]): number[] {
  const out: number[] = [];
  for (const m of marks) {
    if (m.kind !== "digit") continue;
    const [n, place] = m.place!.split(":").map(Number) as [number, number];
    out[n] = (out[n] ?? 0) + m.value! * 10 ** place;
  }
  return out;
}

/**
 * For each mark of the new text, the mark of the old one it comes from, or -1. Digits go by their place. Letters keep
 * their order, so none cross, and long shared runs win over scattered ones; a lone letter only travels when both words
 * are short enough for it to be followed by eye.
 */
export function matchMarks(from: Mark[], to: Mark[]): number[] {
  const out = to.map(() => -1);
  const places = new Map(from.map((m, i) => [m.place, i] as const).filter(([k]) => k !== undefined));
  to.forEach((m, j) => {
    const i = m.place === undefined ? undefined : places.get(m.place);
    if (i !== undefined && from[i]!.kind === m.kind && (m.kind === "digit" || from[i]!.text === m.text)) out[j] = i;
  });
  const a = from.map((m, i) => [m, i] as const).filter(([m]) => m.place === undefined), b = to.map((m, j) => [m, j] as const).filter(([m]) => m.place === undefined);
  const n = a.length, m = b.length;
  // score[i][j]: the best from i and j on. A letter that follows a matched one counts for more.
  const score = Array.from({ length: n + 1 }, () => new Float64Array(m + 1)), chain = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      const same = a[i]![0].text === b[j]![0].text;
      if (same) chain[i]![j] = chain[i + 1]![j + 1]! + 1;
      const skip = Math.max(score[i + 1]![j]!, score[i]![j + 1]!);
      const take = same ? score[i + 1]![j + 1]! + (a[i]![0].kind === "space" ? 0.5 : 1) + (chain[i]![j]! > 1 ? 0.6 : 0) : -1;
      score[i]![j] = Math.max(skip, take);
    }
  }
  const picked: [number, number][] = [];
  for (let i = 0, j = 0; i < n && j < m; ) {
    const same = a[i]![0].text === b[j]![0].text;
    const take = same ? score[i + 1]![j + 1]! + (a[i]![0].kind === "space" ? 0.5 : 1) + (chain[i]![j]! > 1 ? 0.6 : 0) : -1;
    if (same && take >= score[i]![j]! - 1e-9) picked.push([i++, j++]);
    else if (score[i + 1]![j]! >= score[i]![j + 1]!) i++;
    else j++;
  }
  const short = Math.max(n, m) <= 6;
  picked.forEach(([i, j], k) => {
    const before = picked[k - 1], after = picked[k + 1];
    const run = (before && before[0] === i - 1 && before[1] === j - 1) || (after && after[0] === i + 1 && after[1] === j + 1);
    // The same place in both words is not a journey, whatever its neighbors do.
    if (run || short || i === j) out[b[j]![1]] = a[i]![1];
  });
  return out;
}

/** Where a digit wheel must turn to show `value`, going up for a number that grew and down for one that shrank. */
export function wheelTarget(now: number, value: number, way: number): number {
  const at = Math.round(now), here = ((at % 10) + 10) % 10;
  let by = value - here;
  if (way > 0 && by < 0) by += 10;
  if (way < 0 && by > 0) by -= 10;
  if (way === 0) by = by > 5 ? by - 10 : by < -5 ? by + 10 : by;
  return at + by;
}
