"use client";

/** Finding addresses in text and showing them honestly. No DOM. */

const ADDRESS = /(?:https?:\/\/|www\.)[^\s<>"'`]+/gi;
const PAIRS: Record<string, string> = { ")": "(", "]": "[", "}": "{" };

/** Takes off what belongs to the sentence and not to the address: a period, a closing bracket nobody opened. */
function trimEnd(s: string): string {
  for (;;) {
    const last = s.at(-1) ?? "", open = PAIRS[last];
    if (/[.,;:!?…*_~]/.test(last) || (open && s.split(last).length > s.split(open).length)) s = s.slice(0, -1);
    else return s;
  }
}

/** Every web address in a text, in order, each once. "www." alone counts and gets https. */
export function findLinks(text: string): string[] {
  const out: string[] = [];
  for (const [raw] of text.matchAll(ADDRESS)) {
    const cut = trimEnd(raw), full = /^www\./i.test(cut) ? `https://${cut}` : cut;
    const url = webAddress(full);
    if (url && url.hostname.includes(".") && !out.includes(full)) out.push(full);
  }
  return out;
}

/** The parsed address when it is a web page, else null: no javascript:, data: or file:. */
export function webAddress(url: string): URL | null {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u : null;
  } catch {
    return null;
  }
}

/**
 * The parts of an address worth showing: where it really goes, and the path. A name and password in front of the site
 * ("https://bank.example@other.example") are left out, since they are there to mislead.
 */
export function addressParts(url: string): { host: string; path: string } {
  const u = webAddress(url);
  if (!u) return { host: url, path: "" };
  let path = u.pathname === "/" ? "" : u.pathname;
  try {
    path = decodeURI(path);
  } catch {
    // Kept as it is written.
  }
  return { host: u.host.replace(/^www\./, ""), path: path.replace(/\/$/, "") };
}

/** Pictures may come from the web, from the app itself or from memory, never from a script. */
export const safePicture = (src: string | undefined) => (src && /^(https?:\/\/|blob:|data:image\/|\.{0,2}\/)/i.test(src) ? src : null);
