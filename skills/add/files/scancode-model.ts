"use client";

/**
 * Two codes a scanner reads, made from their data: Code 128 (ISO/IEC 15417, code set B) as bar widths, and QR codes
 * (ISO/IEC 18004, byte mode, versions 1 to 5) as a grid of modules. Plain functions, no DOM.
 */

/* ---------------------------------------------------------------- Code 128 --------------------------------------- */

const WIDTHS =
  "212222222122222221121223121322131222122213122312132212221213221312231212112232122132122231113222123122123221223211221132221231213212223112312131311222321122321221312212322112322211212123212321232121111323131123131321112313132113132311211313231113231311112133112331132131113123113321133121313121211331231131213113213311213131311123311321331121312113312311332111314111221411431111111224111422121124121421141122141221112214112412122114122411142112142211241211221114413111241112134111111242121142121241114212124112124211411212421112421211212141214121412121111143111341131141114113114311411113411311113141114131311141411131211412211214211232";
const START_B = 104, STOP = "2331112";

/** The widths of a Code 128 barcode, bar then space then bar, in modules. Printable ASCII only; null for anything else. */
export function code128(text: string): number[] | null {
  if (!text || /[^ -~]/.test(text)) return null;
  const values = Array.from(text, (c) => c.charCodeAt(0) - 32);
  const check = values.reduce((sum, v, i) => sum + v * (i + 1), START_B) % 103;
  return Array.from([START_B, ...values, check].map((v) => WIDTHS.slice(v * 6, v * 6 + 6)).join("") + STOP, Number);
}

/* -------------------------------------------------------------------- QR ----------------------------------------- */

/** Data bytes, error correction bytes and level bits per version: medium while it fits one block, then low. */
const VERSIONS = [
  { version: 1, data: 16, ec: 10, level: 0 },
  { version: 2, data: 28, ec: 16, level: 0 },
  { version: 3, data: 44, ec: 26, level: 0 },
  { version: 4, data: 80, ec: 20, level: 1 },
  { version: 5, data: 108, ec: 26, level: 1 },
];

const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x;
  LOG[x] = i;
  x = x & 128 ? ((x << 1) ^ 0x11d) & 255 : x << 1;
}

/** Reed-Solomon check bytes over GF(256). */
function errorBytes(data: number[], count: number): number[] {
  let poly = [1];
  for (let i = 0; i < count; i++) poly = [...poly, 0].map((c, j) => c ^ (j && poly[j - 1] ? EXP[LOG[poly[j - 1]!]! + i]! : 0));
  const rest = [...data, ...new Array<number>(count).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const lead = rest[i]!;
    if (lead) poly.forEach((c, j) => (rest[i + j]! ^= EXP[LOG[c]! + LOG[lead]!]!));
  }
  return rest.slice(data.length);
}

const MASKS: ((r: number, c: number) => boolean)[] = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

/** How hard a grid is to read, by the standard's four rules; the mask with the least wins. */
function penalty(grid: boolean[][]): number {
  const n = grid.length;
  let sum = 0, dark = 0;
  const lines = [...grid, ...grid.map((_, c) => grid.map((row) => row[c]!))];
  for (const line of lines) {
    for (let i = 0, run = 1; i < n; i++) {
      if (i + 1 < n && line[i] === line[i + 1]) run++;
      else {
        if (run >= 5) sum += run - 2;
        run = 1;
      }
    }
    const s = line.map((x) => (x ? "1" : "0")).join("");
    for (const pattern of ["10111010000", "00001011101"]) for (let i = s.indexOf(pattern); i >= 0; i = s.indexOf(pattern, i + 1)) sum += 40;
  }
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (grid[r]![c]) dark++;
    if (r && c && grid[r]![c] === grid[r - 1]![c] && grid[r]![c] === grid[r]![c - 1] && grid[r]![c] === grid[r - 1]![c - 1]) sum += 3;
  }
  return sum + Math.floor(Math.abs((dark * 20) / (n * n) - 10)) * 10;
}

/** The modules of a QR code, true for dark, row by row, without its quiet zone. Null for text over 106 bytes. */
export function qrCode(text: string): boolean[][] | null {
  const bytes = Array.from(new TextEncoder().encode(text));
  const v = VERSIONS.find((x) => bytes.length <= x.data - 2);
  if (!v || !bytes.length) return null;
  const bits: number[] = [];
  const put = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >> i) & 1);
  };
  put(4, 4);
  put(bytes.length, 8);
  for (const b of bytes) put(b, 8);
  put(0, Math.min(4, v.data * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = Array.from({ length: bits.length / 8 }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((s, b) => s * 2 + b, 0));
  for (let pad = 0xec; data.length < v.data; pad ^= 0xec ^ 0x11) data.push(pad);
  const stream = [...data, ...errorBytes(data, v.ec)].flatMap((b) => Array.from({ length: 8 }, (_, i) => (b >> (7 - i)) & 1));

  const n = 17 + 4 * v.version;
  const fixed: (boolean | null)[][] = Array.from({ length: n }, () => new Array<boolean | null>(n).fill(null));
  const finder = (r0: number, c0: number) => {
    for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
      if (r0 + r < 0 || r0 + r >= n || c0 + c < 0 || c0 + c >= n) continue;
      const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
      fixed[r0 + r]![c0 + c] = ring !== 2 && ring !== 4;
    }
  };
  finder(0, 0);
  finder(0, n - 7);
  finder(n - 7, 0);
  if (v.version > 1) for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) fixed[n - 7 + r]![n - 7 + c] = Math.max(Math.abs(r), Math.abs(c)) !== 1;
  for (let i = 8; i < n - 8; i++) fixed[6]![i] = fixed[i]![6] = i % 2 === 0;
  fixed[n - 8]![8] = true;

  const build = (mask: number) => {
    const grid = fixed.map((row) => [...row]);
    // Level and mask with their own check bits, written twice around the finders.
    let word = (v.level << 3) | mask, rest = word << 10;
    for (let i = 14; i >= 10; i--) if ((rest >> i) & 1) rest ^= 0x537 << (i - 10);
    word = ((word << 10) | rest) ^ 0x5412;
    for (let i = 0; i < 15; i++) {
      const bit = ((word >> i) & 1) === 1;
      if (i < 8) grid[8]![n - 1 - i] = bit;
      else grid[n - 15 + i]![8] = bit;
      if (i < 6) grid[i]![8] = bit;
      else if (i < 8) grid[i + 1]![8] = bit;
      else grid[8]![i === 8 ? 7 : 14 - i] = bit;
    }
    let at = 0;
    for (let right = n - 1, up = true; right > 0; right -= 2, up = !up) {
      if (right === 6) right = 5;
      for (let k = 0; k < n; k++) {
        const r = up ? n - 1 - k : k;
        for (const c of [right, right - 1]) if (grid[r]![c] === null) grid[r]![c] = ((stream[at++] ?? 0) === 1) !== MASKS[mask]!(r, c);
      }
    }
    return grid as boolean[][];
  };
  return MASKS.map((_, m) => build(m)).reduce((a, b) => (penalty(b) < penalty(a) ? b : a));
}

/** Rows of modules as one path, joined where they touch, on a grid of one unit per module. */
export const gridPath = (grid: boolean[][]) =>
  grid.map((row, r) => {
    let d = "";
    for (let c = 0; c < row.length; c++) {
      if (!row[c]) continue;
      const from = c;
      while (row[c + 1]) c++;
      d += `M${from} ${r}h${c - from + 1}v1h-${c - from + 1}z`;
    }
    return d;
  }).join("");

/** The dark bars as one path, one unit tall, and how many modules wide the code is. */
export function barsPath(widths: number[]): { d: string; width: number } {
  let x = 0, d = "";
  widths.forEach((w, i) => {
    if (i % 2 === 0) d += `M${x} 0h${w}v1h-${w}z`;
    x += w;
  });
  return { d, width: x };
}
