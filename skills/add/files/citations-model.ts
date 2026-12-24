"use client";

/* Citations in an answer: finding the markers in text that may still be arriving, numbering the sources, and finding
   the quoted words inside a source. Plain functions, no DOM. */

/** Something the answer was written from. */
export interface CitedSource {
  id: string;
  title: string;
  /** Who published it, in words: "Harbor Research". Its first letter becomes the mark. */
  site: string;
  /** Where it opens. */
  url?: string;
  /** When it was published or last changed, as an ISO date. */
  date?: string;
  /** The part of the source the agent read, as plain text. Quotes are found and marked in it. */
  passage?: string;
  /** Why it can no longer be opened: "The page was taken down in November." */
  unavailable?: string;
}

/** One claim in the answer and the words behind it. */
export interface Citation {
  /** The id used in the text: a citation "c1" is written [[c1]]. */
  id: string;
  /** The source's id. */
  source: string;
  /** The exact words in the source. */
  quote?: string;
  /** Whether the source backs up the claim. Default "yes". */
  supports?: "yes" | "partly" | "no";
  /** What is off, when it only partly does or does not: "It says 2024, not 2025." */
  note?: string;
}

/** How a citation holds up: good, partly, not backed up, gone, a quote that is not in the text, or still on its way. */
export type CitationStatus = "good" | "partly" | "unsupported" | "gone" | "missing-quote" | "pending";

export type AnswerPart =
  | { kind: "text"; text: string }
  | { kind: "marker"; /** Unique in the answer: the same citation can be used twice. */ key: string; id: string; /** The source's number; null until its source is known. */ number: number | null; /** The sentence it stands behind. */ claim: string };

export interface ParsedAnswer {
  /** Paragraphs, each a run of text and markers. */
  paragraphs: AnswerPart[][];
  /** Source ids in the order they are first cited. Their place is their number. */
  order: string[];
}

const MARKER = /\[\[([\w.-]+)\]\]/g;

/** The last sentence of a stretch of text. */
export function lastSentence(text: string): string {
  const t = text.trim();
  // A full stop ends a sentence when a space and a capital, a digit or a quote follow; "3.5" and "e.g. this" do not.
  let from = 0;
  for (const m of t.matchAll(/[.!?…]["”’)]?\s+(?=[\p{Lu}\d"“‘(])/gu)) if (m.index + m[0].length < t.length) from = m.index + m[0].length;
  return t.slice(from).trim();
}

/** Splits an answer into text and markers. While it is `streaming`, a marker cut in half at the end is held back. */
export function parseAnswer(answer: string, citations: Citation[], streaming = false): ParsedAnswer {
  const text = streaming ? answer.replace(/\[(\[[\w.-]*\]?)?$/, "") : answer;
  const byId = new Map(citations.map((c) => [c.id, c]));
  const order: string[] = [];
  let n = 0;
  const paragraphs = text.split(/\n{2,}/).filter((p) => p.trim()).map((p) => {
    const parts: AnswerPart[] = [];
    let at = 0, plain = "";
    for (const m of p.matchAll(MARKER)) {
      const before = p.slice(at, m.index);
      if (before) parts.push({ kind: "text", text: before });
      plain += before;
      const source = byId.get(m[1]!)?.source;
      if (source && !order.includes(source)) order.push(source);
      parts.push({ kind: "marker", key: `m${n++}`, id: m[1]!, number: source ? order.indexOf(source) + 1 : null, claim: lastSentence(plain) });
      at = m.index + m[0].length;
    }
    if (at < p.length) parts.push({ kind: "text", text: p.slice(at) });
    return parts;
  });
  return { paragraphs, order };
}

/** Letters and digits with the marks people type differently made the same, and where each one came from. */
function flatten(text: string): { flat: string; at: number[] } {
  let flat = "";
  const at: number[] = [];
  let gap = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (/\s/.test(c)) {
      gap = flat.length > 0;
      continue;
    }
    if (gap) (flat += " "), at.push(i - 1), (gap = false);
    // One character in, one character out, so places still line up: "İ" would turn into two.
    const low = c.toLowerCase();
    flat += /[‘’‚′]/.test(c) ? "'" : /[“”„″]/.test(c) ? '"' : /[‐‑–—]/.test(c) ? "-" : low.length === 1 ? low : c;
    at.push(i);
  }
  return { flat, at };
}

/** Where a quote sits in a passage, whatever the spacing, case or kind of quotation marks. Null when it is not there. */
export function findQuote(passage: string, quote: string): { from: number; to: number } | null {
  const p = flatten(passage), q = flatten(quote).flat;
  if (!q) return null;
  const i = p.flat.indexOf(q);
  return i < 0 ? null : { from: p.at[i]!, to: p.at[i + q.length - 1]! + 1 };
}

/** What to tell the reader about a citation. */
export function citationStatus(c: Citation | undefined, s: CitedSource | undefined): CitationStatus {
  if (!c || !s) return "pending";
  if (s.unavailable) return "gone";
  if (c.supports === "no") return "unsupported";
  if (c.quote && s.passage && !findQuote(s.passage, c.quote)) return "missing-quote";
  return c.supports === "partly" ? "partly" : "good";
}

/** A link that opens the page at the quoted words, where the browser can (a text fragment). */
export function quoteUrl(url: string, quote?: string): string {
  if (!quote || url.includes("#")) return url;
  const enc = (s: string) => encodeURIComponent(s).replace(/-/g, "%2D");
  const words = quote.trim().split(/\s+/);
  // Long quotes go by their first and last words, which is what text fragments are made for.
  const text = words.length > 8 ? `${enc(words.slice(0, 4).join(" "))},${enc(words.slice(-4).join(" "))}` : enc(words.join(" "));
  return `${url}#:~:text=${text}`;
}
