"use client";

/** The shortest a bar is drawn, so a small value next to large ones can still be seen, and found with the pointer. */
const LEAST = 2;

/**
 * Where the bars of one stack start and end, in pixels from the baseline. `lengths` are true to scale and share a sign.
 * Each one gives up `gap` at its far end, but the last. One too short to see is drawn at 2px, and the bars after it
 * give up that space, so the stack still ends where its total is.
 */
export function stackSpans(lengths: number[], gap: number): { at: number; length: number }[] {
  let sum = 0;
  let next = 0;
  return lengths.map((length, i) => {
    const at = next;
    sum += length;
    const size = Math.max(LEAST, sum - at - (i < lengths.length - 1 ? gap : 0));
    next = Math.max(sum, at + size + gap);
    return { at, length: size };
  });
}
