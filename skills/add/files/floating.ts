"use client";

/** Placing a floating list next to a point in text. Plain functions, so the tests can import them. */

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * Where a list of size w x h opens for a caret marker inside a field: under the marker's line, starting at the marker
 * (its end edge in right-to-left text), flipped above the line when there is no room below, and kept `pad` pixels
 * inside the viewport. A marker scrolled out of the field's view is held to the field's visible lines.
 */
export function placeUnderLine(o: { marker: Box; field: Box; line: number; w: number; h: number; vw: number; vh: number; rtl: boolean; pad?: number; gap?: number }) {
  const { marker, field, line, w, h, vw, vh, rtl, pad = 8, gap = 4 } = o;
  const lineTop = Math.min(Math.max(marker.top, field.top), field.bottom - line);
  const left = Math.max(pad, Math.min(rtl ? marker.right + 8 - w : marker.left - 8, vw - w - pad));
  const below = lineTop + line + gap;
  const above = below + h > vh - pad && lineTop - gap - h >= pad;
  return { left, top: above ? lineTop - gap - h : below, above };
}
