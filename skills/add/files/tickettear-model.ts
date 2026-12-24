"use client";

/**
 * The paper of a ticket: its outline with a row of half holes where the stub comes off, how far a pull has torn it, and
 * the curl of the part that is loose. Plain functions, no DOM.
 */

export interface TicketShape {
  /** The body of the ticket and its stub, in pixels. */
  body: number;
  stub: number;
  height: number;
  /** Outer corners. */
  radius: number;
  /** Radius of one hole of the perforation, and the space from one hole to the next. */
  hole: number;
  pitch: number;
}

const f = (v: number) => Math.round(v * 100) / 100;

/** The middles of the holes, evenly spaced so the row starts and ends with half a bridge of paper. */
export function holes({ height, hole, pitch }: Pick<TicketShape, "height" | "hole" | "pitch">): number[] {
  const n = Math.max(1, Math.floor((height - hole * 2) / pitch)), step = height / n;
  return Array.from({ length: n }, (_, i) => step * (i + 0.5));
}

/**
 * The outlines of the body and the stub, each starting at its own left edge. Both have half of every hole, so together
 * they show a row of holes and apart each keeps its bitten edge. `flip` puts the stub on the left, for right-to-left.
 */
export function ticketPaths(s: TicketShape, flip = false): { body: string; stub: string } {
  const row = holes(s), { height: h, hole: o } = s;
  const piece = (w: number, bitten: "left" | "right") => {
    const r = Math.min(s.radius, w / 2, h / 2);
    // Drawn with the bitten edge on the right, then mirrored for the other piece.
    const x = (v: number) => f(bitten === "right" ? v : w - v), turn = bitten === "right" ? 1 : 0;
    const round = (tx: number, ty: number) => (r ? `A${r} ${r} 0 0 ${turn} ${x(tx)} ${f(ty)}` : "");
    return `M${x(r)} 0H${x(w)}${row.map((y) => `V${f(y - o)}A${o} ${o} 0 0 ${1 - turn} ${x(w)} ${f(y + o)}`).join("")}V${f(h)}H${x(r)}${round(0, h - r)}V${f(r)}${round(r, 0)}Z`;
  };
  return { body: piece(s.body, flip ? "left" : "right"), stub: piece(s.stub, flip ? "right" : "left") };
}

/** How many pixels of pull tear the whole length. */
export const pullLength = (s: Pick<TicketShape, "height">) => s.height * 0.95;

/**
 * How far along the perforation a pull has torn, 0 to 1. Paper holds at each bridge between two holes and then lets go
 * of it at once, so the tear moves in small steps that follow the hand without lagging behind it.
 */
export function tearFront(pull: number, s: Pick<TicketShape, "height" | "hole" | "pitch">): number {
  const n = holes(s).length, share = Math.max(0, Math.min(1, pull / pullLength(s))) * n, at = Math.floor(share), rest = share - at;
  return Math.min(1, (at + rest ** 3 * (rest * (6 * rest - 15) + 10)) / n);
}

export interface PaperPoint {
  /** Away from the body, down the ticket, and off the table, in pixels. */
  x: number;
  y: number;
  z: number;
  /** How far the paper has turned up here, in radians. */
  bend: number;
}

/**
 * Where a point of the stub `along` the perforation lies while the first `torn` pixels are loose: flat past the tear, and
 * before it on a curl that grows with the loose length and leans away from the body. Measured from the torn end.
 */
export function paperAt(along: number, torn: number, curl: number): PaperPoint {
  const loose = torn - along;
  if (loose <= 0 || curl === 0) return { x: 0, y: along, z: 0, bend: 0 };
  // One radian every 115 pixels, never past about 70 degrees: paper, not a ribbon.
  const most = 1.2 * curl, rate = curl / 115, turned = Math.min(most, rate * loose);
  const arc = turned / rate, straight = loose - arc;
  const z = (1 - Math.cos(turned)) / rate + straight * Math.sin(turned), y = torn - Math.sin(turned) / rate - straight * Math.cos(turned);
  return { x: curl * 0.0018 * loose * loose, y, z, bend: turned };
}

/** The transform that lays the flat strip between two points of the stub onto the curl, for matrix3d. */
export function stripMatrix(from: number, to: number, torn: number, curl: number, out: 1 | -1, height: number, fromEnd: boolean): number[] {
  // Told from the end that tears: a tear from the bottom is the same paper upside down.
  const at = (y: number) => {
    const p = paperAt(fromEnd ? height - y : y, torn, curl);
    return { x: p.x * out, y: fromEnd ? height - p.y : p.y, z: p.z };
  };
  const a = at(from), b = at(to), h = to - from;
  const ex = (b.x - a.x) / h, ey = (b.y - a.y) / h, ez = (b.z - a.z) / h;
  return [1, 0, 0, 0, ex, ey, ez, 0, 0, 0, 1, 0, a.x - ex * from, a.y - ey * from, a.z - ez * from, 1];
}

/**
 * How hard the hand pulls the stub off: away from the body counts in full, along the tear less, and pushing it back
 * into the body not at all.
 */
export const pullOf = (dx: number, dy: number, fromEnd: boolean) => Math.max(0, dx + Math.max(0, fromEnd ? -dy : dy) * 0.75);
