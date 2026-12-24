"use client";

/**
 * What a screen reader calls one thumb. A single thumb has the slider's own name. In a range each needs its own, or
 * both are announced alike: "Minimum price" and "Maximum price", or just "Minimum" when the name is a visible label,
 * which the group around the thumbs already says.
 */
export function thumbName(index: number, count: number, label?: string, own?: string[]): string | undefined {
  if (own?.[index] != null) return own[index];
  if (count < 2) return label;
  const place = count === 2 ? (index === 0 ? "Minimum" : "Maximum") : `Value ${index + 1} of ${count}`;
  return label ? (count === 2 ? `${place} ${label.charAt(0).toLowerCase()}${label.slice(1)}` : `${label}, ${place.toLowerCase()}`) : place;
}
