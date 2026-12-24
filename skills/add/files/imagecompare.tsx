"use client";

import { type CSSProperties, type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import { cx } from "./lib";
import { useDir } from "./provider";
import { ChevronsLeftRightIcon } from "./icon-set";

export interface CompareImage {
  src: string;
  alt: string;
}

export interface ImageCompareProps {
  before: CompareImage;
  after: CompareImage;
  /** Default "Before". */
  beforeLabel?: string;
  /** Default "After". */
  afterLabel?: string;
  /** How much of the before image shows, 0 to 100. */
  value?: number;
  /** Default 50. */
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  /** Default "16 / 9". */
  aspectRatio?: string;
  className?: string;
}

const clamp = (n: number) => Math.min(100, Math.max(0, n));

/**
 * A before and an after image in one frame, split by a divider. The divider's handle is a slider: drag it, press
 * anywhere on the images, or use the arrow keys.
 */
export function ImageCompare({ before, after, beforeLabel = "Before", afterLabel = "After", value, defaultValue = 50, onValueChange, aspectRatio = "16 / 9", className }: ImageCompareProps) {
  const [inner, setInner] = useState(defaultValue);
  const dir = useDir();
  const pos = clamp(value ?? inner);
  const frame = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  const set = (n: number) => {
    const next = Math.round(clamp(n) * 10) / 10;
    if (value === undefined) setInner(next);
    onValueChange?.(next);
  };
  const fromPointer = (e: PointerEvent) => {
    const box = frame.current!.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    set(x * 100);
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    fromPointer(e);
    // Keep the keyboard on the handle after a press, so the arrow keys continue from there.
    handle.current?.focus({ preventScroll: true });
    e.preventDefault();
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const big = e.shiftKey ? 10 : 1;
    const moves: Record<string, number> = { ArrowLeft: -big, ArrowDown: -big, ArrowRight: big, ArrowUp: big, PageDown: -10, PageUp: 10 };
    if (e.key in moves) set(pos + moves[e.key]!);
    else if (e.key === "Home") set(0);
    else if (e.key === "End") set(100);
    else return;
    e.preventDefault();
  };

  const rounded = Math.round(pos);
  return (
    <div
      ref={frame}
      className={cx("sui-imagecompare", className)}
      style={{ aspectRatio, "--_pos": `${pos}%` } as CSSProperties}
      data-dragging={dragging ? "" : undefined}
      onPointerDown={down}
      onPointerMove={(e) => dragging && fromPointer(e)}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
      role="group"
      aria-label="Image comparison"
      // Images do not flip in right-to-left layouts, so neither does the divider.
      dir="ltr"
    >
      <img className="sui-imagecompare-image" src={before.src} alt={before.alt} draggable={false} />
      <img className="sui-imagecompare-image sui-imagecompare-after" src={after.src} alt={after.alt} draggable={false} />
      {/* The labels keep the page's own direction for their text, while their places stay physical. */}
      <span className="sui-imagecompare-label" aria-hidden="true" style={{ opacity: pos < 18 ? 0 : 1 }}>
        <bdi dir={dir}>{beforeLabel}</bdi>
      </span>
      <span className="sui-imagecompare-label sui-imagecompare-label-after" aria-hidden="true" style={{ opacity: pos > 82 ? 0 : 1 }}>
        <bdi dir={dir}>{afterLabel}</bdi>
      </span>
      <div className="sui-imagecompare-divider" />
      <div
        ref={handle}
        className="sui-imagecompare-handle"
        role="slider"
        tabIndex={0}
        aria-label={`${beforeLabel} and ${afterLabel.toLowerCase()} divider`}
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={rounded}
        aria-valuetext={`${rounded}% ${beforeLabel.toLowerCase()}, ${100 - rounded}% ${afterLabel.toLowerCase()}`}
        onKeyDown={key}
      >
        <ChevronsLeftRightIcon className="sui-imagecompare-grip" />
      </div>
    </div>
  );
}
