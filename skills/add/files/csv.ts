"use client";

/**
 * Reads and writes comma-separated files the way people really have them: quoted cells with commas, quotes and line
 * breaks inside, semicolons or tabs instead of commas, a byte order mark, Windows line ends, Excel's "sep=" line.
 * Plain functions, no DOM.
 */

export type CsvSeparator = "," | ";" | "\t" | "|";
export const csvSeparators: CsvSeparator[] = [",", ";", "\t", "|"];
export const separatorName: Record<CsvSeparator, string> = { ",": "commas", ";": "semicolons", "\t": "tabs", "|": "vertical bars" };

export interface CsvRecord {
  cells: string[];
  /** The line of the file the record starts on, 1-based. A cell with line breaks makes a record span several. */
  line: number;
}

export interface CsvTable {
  separator: CsvSeparator;
  /** Every record that isn't blank, the header included. */
  records: CsvRecord[];
  /** The most cells in one record. */
  width: number;
  /** The line of a quote that is never closed. Everything after it landed in one cell. */
  openQuote: number | null;
}

/** Takes off a byte order mark and Excel's "sep=;" line, and says which separator that line named. */
function opening(text: string): { at: number; line: number; separator?: CsvSeparator } {
  let at = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  const hint = /^sep=(.)\r?\n?/i.exec(text.slice(at, at + 16));
  if (hint && (csvSeparators as string[]).includes(hint[1]!)) return { at: (at += hint[0].length), line: 2, separator: hint[1] as CsvSeparator };
  return { at, line: 1 };
}

/**
 * One record at a time, so a caller can stop early or rest between slices of a big file. Returns the line of a quote
 * that never closes, or null.
 */
export function* readRecords(text: string, separator: CsvSeparator, from = 0, firstLine = 1): Generator<CsvRecord, number | null> {
  const n = text.length;
  let at = from, line = firstLine, cells: string[] = [], start = line, openQuote: number | null = null;
  while (at < n) {
    let cell = "";
    if (text[at] === '"') {
      const opened = line;
      at++;
      for (;;) {
        const close = text.indexOf('"', at);
        if (close === -1) {
          cell += text.slice(at);
          at = n;
          openQuote = opened;
          break;
        }
        cell += text.slice(at, close);
        if (text[close + 1] !== '"') {
          at = close + 1;
          break;
        }
        cell += '"';
        at = close + 2;
      }
      for (let i = 0; i < cell.length; i++) if (cell[i] === "\n" || (cell[i] === "\r" && cell[i + 1] !== "\n")) line++;
    }
    // The rest of an unquoted cell, or anything stray after a closing quote.
    let end = at;
    while (end < n && text[end] !== separator && text[end] !== "\n" && text[end] !== "\r") end++;
    cell += text.slice(at, end);
    cells.push(cell);
    at = end;
    if (at < n && text[at] === separator) {
      at++;
      // A separator at the very end leaves one more, empty, cell.
      if (at < n) continue;
      cells.push("");
    }
    if (at < n) {
      at += text[at] === "\r" && text[at + 1] === "\n" ? 2 : 1;
      line++;
    }
    if (cells.some((c) => c.trim() !== "")) yield { cells, line: start };
    cells = [];
    start = line;
  }
  return openQuote;
}

/** The separator that splits the first records into the same number of cells, more than one, most consistently. */
export function guessSeparator(text: string): CsvSeparator {
  const from = opening(text);
  if (from.separator) return from.separator;
  let best: CsvSeparator = ",", bestScore = 0;
  // On a tie the comma loses: it is the one that also turns up inside values.
  for (const s of ["\t", ";", "|", ","] as const) {
    const counts: number[] = [];
    for (const r of readRecords(text.length > 200_000 ? text.slice(0, 200_000) : text, s, from.at)) {
      counts.push(r.cells.length);
      if (counts.length === 30) break;
    }
    const first = counts[0] ?? 0;
    if (first < 2) continue;
    // Agreement matters first, then more columns.
    const score = counts.filter((c) => c === first).length / counts.length + Math.min(first, 50) / 1000;
    if (score > bestScore) (best = s), (bestScore = score);
  }
  return best;
}

/** Starts reading a whole file: the separator and a generator of its records. */
export function openCsv(text: string, separator?: CsvSeparator) {
  const from = opening(text);
  const used = separator ?? from.separator ?? guessSeparator(text);
  return { separator: used, records: readRecords(text, used, from.at, from.line) };
}

/** A whole file at once. */
export function parseCsv(text: string, separator?: CsvSeparator): CsvTable {
  const { separator: used, records: source } = openCsv(text, separator);
  const records: CsvRecord[] = [];
  let width = 0;
  for (;;) {
    const next = source.next();
    if (next.done) return { separator: used, records, width, openQuote: next.value };
    records.push(next.value);
    width = Math.max(width, next.value.cells.length);
  }
}

/** The bytes of a file as text: UTF-8 or UTF-16 by their byte order mark, UTF-8 when valid, otherwise Windows-1252, as older spreadsheets save. */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** Writes records back, quoting only the cells that need it. */
export function toCsv(rows: (string | number)[][], separator: CsvSeparator = ","): string {
  const cell = (v: string | number) => {
    const s = String(v);
    return s.includes(separator) || /["\r\n]|^\s|\s$/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  return rows.map((r) => r.map(cell).join(separator)).join("\r\n");
}
