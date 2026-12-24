"use client";

/** Where every cover on the shelf stands, and where the shelf comes to rest. Plain functions, no DOM. */

import { coast } from "./spring-model";

export interface ShelfShape {
  /** Width of one cover in pixels. */
  size: number;
  /** How far a cover at the side is turned, in degrees. */
  angle: number;
}

export interface CoverPose {
  /** From the middle of the shelf, along the reading direction. */
  x: number;
  z: number;
  /** Turn around the upright axis in degrees, for left-to-right pages. */
  turn: number;
  /** 0 in full light, up to 1 for the darkest. */
  shade: number;
  /** 1 on the shelf, 0 past its ends. */
  seen: number;
  /** Who stands in front. */
  layer: number;
}

/** How far the eye is from the covers, in cover widths. */
export const EYE = 4.2;
const REACH = 5;

/**
 * The pose of a cover `off` places from the middle. The first step out is wide, so the cover that leaves has cleared
 * the one that arrives before they trade places in front; after that they stand close together.
 */
export function coverPose(off: number, { size, angle }: ShelfShape): CoverPose {
  const near = Math.max(-1, Math.min(1, off)), swing = Math.sin((near * Math.PI) / 2), far = Math.abs(off);
  return {
    x: size * (0.72 * swing + 0.25 * (off - near)),
    z: -size * 0.42 * (1 - Math.cos((near * Math.PI) / 2)) ,
    turn: -angle * swing,
    shade: Math.min(0.62, 0.3 * Math.abs(swing) + 0.08 * Math.max(0, far - 1)),
    seen: Math.max(0, Math.min(1, REACH - far)),
    layer: 1000 - Math.round(far * 100),
  };
}

/** The two upright edges of a cover as the eye sees them, from the middle of the shelf. */
export function coverEdges(off: number, shape: ShelfShape): [number, number] {
  const { x, z, turn } = coverPose(off, shape), a = (turn * Math.PI) / 180, half = shape.size / 2, eye = shape.size * EYE;
  const see = (side: number) => {
    const depth = z - side * half * Math.sin(a);
    return ((x + side * half * Math.cos(a)) * eye) / (eye - depth);
  };
  const l = see(-1), r = see(1);
  return l < r ? [l, r] : [r, l];
}

/** The cover the shelf rests on when let go at `at`, moving `speed` covers a second. */
export function restingCover(at: number, speed: number, count: number, from = at): number {
  const to = Math.round(at + coast(speed, 4));
  // A short flick always turns at least one cover.
  const least = Math.abs(speed) > 1.2 && to === Math.round(from) ? to + Math.sign(speed) : to;
  return Math.max(0, Math.min(count - 1, least));
}
