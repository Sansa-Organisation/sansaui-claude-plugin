"use client";

/** Seconds into the piece at which a still shows a whole word: settled, and before the first word leaves for the next. */
export const wordStill = (words: number, hold: number) => (words > 1 ? Math.max(0.5, Math.min(3.6, hold - 0.05)) : 3.6);
