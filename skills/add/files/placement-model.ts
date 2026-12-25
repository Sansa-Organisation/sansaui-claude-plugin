"use client";

/** Sizes of ad and video placements, and the parts of each that an app covers with its own buttons and text. No DOM. */

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** How long one text beside or under the ad may be. Letters, with an emoji as one. */
export interface TextLimit {
  id: "text" | "headline" | "description" | "name" | "title";
  /** What the platform calls it. */
  name: string;
  /** What the platform advises, or shows before it cuts. Longer still runs, but the end may not be seen. */
  advised?: number;
  /** Longer is refused. */
  most?: number;
  source: string;
  checked: string;
}

export interface Placement {
  id: string;
  name: string;
  /** Pixels. */
  width: number;
  height: number;
  /** Room to keep free of words and logos along each edge, in pixels. Leave out when the app names none. */
  keepFree?: { top: number; right: number; bottom: number; left: number };
  /** Covered corners that reach further in than the edges do. */
  corners?: Box[];
  /** The texts that go with it, and how long each may be. Leave out when the app names none. */
  words?: TextLimit[];
  /** Where the numbers come from, and the day they were read there. They change, so look again before a campaign. */
  source?: string;
  checked?: string;
  /** Anything the numbers can't say. */
  note?: string;
}

const share = (width: number, height: number, top: number, right: number, bottom: number, left: number) => ({ top: Math.round(height * top), right: Math.round(width * right), bottom: Math.round(height * bottom), left: Math.round(width * left) });
const checked = "2026-12-23", later = "2026-12-24", meta = "https://www.facebook.com/business/ads-guide/update/image/", google = "https://services.google.com/fh/files/misc/universalsafezones-youtube.pdf", demand = "https://support.google.com/google-ads/answer/17140672", linked = "https://business.linkedin.com/advertise/ads/ads-guide/single-image-ads", pin = "https://help.pinterest.com/en/business/article/pinterest-product-specs", tiktok = "https://ads.tiktok.com/help/article/video-ads-specifications";

const metaWords = (page: string, text: number, headline?: number): TextLimit[] => [
  { id: "text", name: "Primary text", advised: text, source: meta + page, checked: later },
  ...(headline ? [{ id: "headline" as const, name: "Headline", advised: headline, source: meta + page, checked: later }] : []),
];
const googleWords: TextLimit[] = [
  { id: "headline", name: "Headline", most: 40, source: demand, checked: later },
  { id: "description", name: "Description", most: 90, source: demand, checked: later },
  { id: "name", name: "Business name", most: 25, source: demand, checked: later },
];
const linkedText = "https://www.linkedin.com/help/linkedin/answer/a426534";
const linkedWords: TextLimit[] = [
  { id: "text", name: "Introductory text", advised: 150, most: 3000, source: linkedText, checked: later },
  { id: "headline", name: "Headline", advised: 70, most: 200, source: linkedText, checked: later },
];
const pinWords: TextLimit[] = [{ id: "title", name: "Title", advised: 25, most: 100, source: pin, checked: later }];

/** The usual placements, read from each app's own guide. */
export const placements: Placement[] = [
  { id: "instagram-reels", name: "Instagram Reels", width: 1440, height: 2560, keepFree: share(1440, 2560, 0.14, 0.06, 0.35, 0.06), words: metaWords("instagram-reels", 44), source: `${meta}instagram-reels`, checked },
  { id: "instagram-stories", name: "Instagram Stories", width: 1440, height: 2560, keepFree: share(1440, 2560, 0.14, 0.06, 0.35, 0.06), source: `${meta}instagram-story`, checked },
  { id: "instagram-feed", name: "Instagram feed", width: 1440, height: 1800, words: metaWords("instagram-feed", 125, 40), source: `${meta}instagram-feed`, checked },
  { id: "facebook-feed", name: "Facebook feed", width: 1440, height: 1800, words: metaWords("facebook-feed", 150, 27), source: `${meta}facebook-feed`, checked: later },
  { id: "facebook-stories", name: "Facebook Stories", width: 1440, height: 2560, keepFree: share(1440, 2560, 0.14, 0.06, 0.35, 0.06), source: `${meta}facebook-story`, checked: later },
  { id: "youtube-vertical", name: "YouTube vertical", width: 1080, height: 1920, keepFree: { top: 288, right: 192, bottom: 672, left: 48 }, source: google, checked },
  {
    id: "youtube-wide", name: "YouTube wide", width: 1920, height: 1080, keepFree: { top: 38, right: 152, bottom: 143, left: 38 }, source: google, checked,
    corners: [{ x: 0, y: 0, width: 352, height: 166 }, { x: 1487, y: 0, width: 433, height: 133 }, { x: 0, y: 743, width: 856, height: 337 }, { x: 1457, y: 771, width: 463, height: 309 }, { x: 1262, y: 890, width: 658, height: 190 }],
  },
  { id: "youtube-square", name: "YouTube square", width: 1080, height: 1080, keepFree: { top: 48, right: 192, bottom: 390, left: 48 }, corners: [{ x: 534, y: 0, width: 546, height: 105 }], source: google, checked },
  { id: "tiktok", name: "TikTok in-feed", width: 1080, height: 1920, keepFree: { top: 240, right: 120, bottom: 660, left: 120 }, corners: [{ x: 780, y: 840, width: 300, height: 1080 }], source: tiktok, checked: later, note: "Measured from TikTok's own template of April 2025." },
  { id: "tiktok-link", name: "TikTok with a link card", width: 1080, height: 1920, keepFree: { top: 252, right: 120, bottom: 1014, left: 120 }, corners: [{ x: 840, y: 360, width: 240, height: 1560 }], source: tiktok, checked: later, note: "Measured from TikTok's own template for four lines of text. It is from April 2021, though TikTok still offers it. With one line, 812 pixels are covered at the bottom." },
  { id: "pinterest-idea", name: "Pinterest idea ad", width: 1080, height: 1920, keepFree: { top: 270, right: 195, bottom: 440, left: 65 }, words: pinWords, source: pin, checked },
  { id: "pinterest-pin", name: "Pinterest pin", width: 1000, height: 1500, words: pinWords, source: pin, checked },
  { id: "linkedin-wide", name: "LinkedIn wide", width: 1200, height: 628, words: linkedWords, source: linked, checked },
  { id: "linkedin-square", name: "LinkedIn square", width: 1200, height: 1200, words: linkedWords, source: linked, checked },
  { id: "linkedin-tall", name: "LinkedIn tall", width: 720, height: 900, words: linkedWords, source: linked, checked },
  { id: "google-wide", name: "Google Demand Gen wide", width: 1200, height: 628, words: googleWords, source: demand, checked },
  { id: "google-square", name: "Google Demand Gen square", width: 1200, height: 1200, words: googleWords, source: demand, checked },
  { id: "google-vertical", name: "Google Demand Gen vertical", width: 1080, height: 1920, keepFree: { top: 288, right: 192, bottom: 672, left: 48 }, source: demand, checked: later, note: "Google says the covered parts are similar to those of a vertical YouTube video, so these are its numbers.", words: googleWords },
  { id: "google-tall", name: "Google Demand Gen tall", width: 960, height: 1200, words: googleWords, source: demand, checked },
];

export interface TextFit {
  limit: TextLimit;
  letters: number;
  /** "long" is refused, "cut" runs but may be cut. */
  state: "fits" | "cut" | "long";
  /** How many letters too many. */
  over: number;
  /** Where the part begins that may be lost, as an index into the text. */
  from: number;
}

/** Letters as a person counts them: an emoji or an accented letter is one. */
export function lettersOf(text: string): string[] {
  return typeof Intl !== "undefined" && "Segmenter" in Intl ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (s) => s.segment) : [...text];
}

/** Whether a text fits, and what is lost if it doesn't. */
export function textFit(text: string, limit: TextLimit): TextFit {
  const all = lettersOf(text.trim()), letters = all.length, long = limit.most !== undefined && letters > limit.most, most = long ? limit.most! : limit.advised ?? limit.most ?? Number.POSITIVE_INFINITY, over = Math.max(0, letters - most);
  return { limit, letters, state: long ? "long" : over ? "cut" : "fits", over, from: over ? text.length - text.trimStart().length + all.slice(0, most).join("").length : text.length };
}

/** Every covered part as a box: the four edges, then the corners. `mirrored` swaps left and right, for apps read right to left. */
export function coveredParts(p: Placement, mirrored = false): Box[] {
  const f = p.keepFree, W = p.width, H = p.height;
  const all = [...(f ? [{ x: 0, y: 0, width: W, height: f.top }, { x: 0, y: H - f.bottom, width: W, height: f.bottom }, { x: 0, y: 0, width: f.left, height: H }, { x: W - f.right, y: 0, width: f.right, height: H }] : []), ...(p.corners ?? [])].filter((b) => b.width > 0 && b.height > 0);
  return mirrored ? all.map((b) => ({ ...b, x: W - b.x - b.width })) : all;
}

/** The largest area that nothing covers: the place for words and logos. The whole canvas where no covered parts are known. */
export function clearArea(p: Placement, mirrored = false): Box {
  const covered = coveredParts(p, mirrored), sorted = (n: number[]) => [...new Set(n)].sort((a, b) => a - b);
  const xs = sorted([0, p.width, ...covered.flatMap((b) => [b.x, b.x + b.width])]), ys = sorted([0, p.height, ...covered.flatMap((b) => [b.y, b.y + b.height])]);
  let best: Box = { x: 0, y: 0, width: 0, height: 0 };
  xs.forEach((x, i) => {
    for (const x2 of xs.slice(i + 1)) {
      ys.forEach((y, j) => {
        for (const y2 of ys.slice(j + 1)) {
          if ((x2 - x) * (y2 - y) > best.width * best.height && !covered.some((c) => c.x < x2 && c.x + c.width > x && c.y < y2 && c.y + c.height > y)) best = { x, y, width: x2 - x, height: y2 - y };
        }
      });
    }
  });
  return best;
}

export type Edge = "top" | "right" | "bottom" | "left";

/** How far a box reaches into a covered part, and the edge it should move away from. Null when it is clear; `slack` pixels are forgiven. */
export function reachesInto(b: Box, covered: Box[], width: number, height: number, slack = 2): Edge | null {
  let worst = 0, edge: Edge | null = null;
  for (const c of covered) {
    const w = Math.min(b.x + b.width, c.x + c.width) - Math.max(b.x, c.x), h = Math.min(b.y + b.height, c.y + c.height) - Math.max(b.y, c.y);
    if (w <= slack || h <= slack || w * h <= worst) continue;
    worst = w * h;
    // The shortest way out of this part, never off the canvas.
    const ways: [Edge, number][] = [];
    if (c.y <= 0 && c.y + c.height + b.height <= height) ways.push(["top", c.y + c.height - b.y]);
    if (c.y + c.height >= height && c.y >= b.height) ways.push(["bottom", b.y + b.height - c.y]);
    if (c.x <= 0 && c.x + c.width + b.width <= width) ways.push(["left", c.x + c.width - b.x]);
    if (c.x + c.width >= width && c.x >= b.width) ways.push(["right", b.x + b.width - c.x]);
    edge = ways.sort((x, y) => x[1] - y[1])[0]?.[0] ?? (b.y + b.height / 2 < height / 2 ? "top" : "bottom");
  }
  return edge;
}

/** The covered parts as one path, so where two overlap the shade is no darker. */
export const coveredPath = (covered: Box[]) => covered.map((b) => `M${b.x} ${b.y}h${b.width}v${b.height}h${-b.width}z`).join("");
