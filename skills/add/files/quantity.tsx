"use client";

import { type ReactNode, useId, useLayoutEffect, useRef, useState } from "react";
import { cx } from "./lib";
import { atStart, quantityWords } from "./quantity-model";
import { useReducedMotion } from "./reduced-motion";
import { MinusIcon, PlusIcon } from "./icon-set";

export interface QuantityStepperProps {
  value?: number;
  /** Default: the minimum. */
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  /** Default 0, where the stepper becomes the Add button. With any other minimum it is a plain counter that stops there. */
  min?: number;
  max?: number;
  step?: number;
  /** The item, used in the buttons' names: "Add one Oat milk", "Remove one Oat milk". */
  label: string;
  /** Shows the label above the stepper, as on a text field. Leave it out where the item's name is already beside it. */
  showLabel?: boolean;
  /** Default "Add". */
  addLabel?: ReactNode;
  /** "lg" is as tall as the default Button, for beside "Add to cart". Default "md". */
  size?: "md" | "lg";
  /** Read after each change. Default: "3 in cart", or "Guests: 3" for a plain counter. */
  announce?: (value: number) => string;
  disabled?: boolean;
  className?: string;
}

const hidden = { position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap" } as const;

/** Reads "240ms cubic-bezier(...)" into a duration and an easing for the Web Animations API. */
function readMotion(el: HTMLElement) {
  const raw = getComputedStyle(el).getPropertyValue("--sui-quantity-morph").trim();
  const m = raw.match(/^([\d.]+)(ms|s)\s*(.*)$/);
  if (!m) return { duration: 240, easing: "ease" };
  return { duration: Number(m[1]) * (m[2] === "s" ? 1000 : 1), easing: m[3] || "ease" };
}

/**
 * Minus, the count and plus, for carts and orders. At zero it is an Add button; pressing it sets one and the button
 * grows into the stepper, and removing the last one shrinks it back. Focus follows: to plus after Add, to Add after the
 * last is removed. With a minimum of 1 or more, as for a number of guests, there is nothing to add or remove, so it stays
 * a counter. Nothing moves under reduced motion.
 */
export function QuantityStepper({ value, onValueChange, min = 0, defaultValue = min, max = Infinity, step = 1, label, showLabel = false, addLabel = "Add", announce = (n) => quantityWords(n, min, label), size = "md", disabled, className }: QuantityStepperProps) {
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const empty = atStart(current, min);
  const still = useReducedMotion();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const width = useRef<number | null>(null);
  const focusNext = useRef<"plus" | "add" | null>(null);
  const plus = useRef<HTMLButtonElement>(null);
  const add = useRef<HTMLButtonElement>(null);
  const [said, setSaid] = useState("");

  const set = (n: number) => {
    const next = Math.min(max, Math.max(min, n));
    if (next === current) return;
    if (value === undefined) setInner(next);
    onValueChange?.(next);
    setSaid(announce(next));
  };

  // Morph: animate the width from what it was to what it is now, and fade the new content in.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const to = el.getBoundingClientRect().width;
    const from = width.current;
    width.current = to;
    if (focusNext.current === "plus") plus.current?.focus();
    if (focusNext.current === "add") add.current?.focus();
    focusNext.current = null;
    if (from === null || from === to || still || typeof el.animate !== "function") return;
    const { duration, easing } = readMotion(el);
    el.style.overflow = "hidden";
    const a = el.animate([{ width: `${from}px` }, { width: `${to}px` }], { duration, easing });
    for (const child of Array.from(el.children)) (child as HTMLElement).animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: duration * 0.75, easing, delay: duration * 0.25, fill: "backwards" });
    a.onfinish = a.oncancel = () => {
      el.style.overflow = "";
    };
  }, [empty]); // eslint-disable-line react-hooks/exhaustive-deps

  const stepper = (
    <div ref={root} className={cx("sui-quantity", className)} data-size={size} role="group" aria-label={showLabel ? undefined : label} aria-labelledby={showLabel ? id : undefined} data-placeholder={empty ? "" : undefined} style={showLabel ? { alignSelf: "start", justifySelf: "start" } : undefined}>
      {empty ? (
        <button
          ref={add}
          type="button"
          className="sui-quantity-add"
          disabled={disabled || max <= min}
          aria-label={typeof addLabel === "string" ? `${addLabel} ${label}` : undefined}
          onClick={() => {
            focusNext.current = "plus";
            set(current < min ? min : min + step);
          }}
        >
          <PlusIcon />
          {addLabel}
        </button>
      ) : (
        <>
          <button
            type="button"
            className="sui-quantity-button"
            disabled={disabled || current <= min}
            aria-label={`Remove one ${label}`}
            onClick={() => {
              if (atStart(current - step, min)) focusNext.current = "add";
              // Minus is about to be disabled, which would drop the focus on the floor.
              else if (current - step <= min) plus.current?.focus();
              set(current - step);
            }}
          >
            <MinusIcon />
          </button>
          <span className="sui-quantity-value" aria-hidden="true">
            {current}
          </span>
          <button ref={plus} type="button" className="sui-quantity-button" disabled={disabled || current >= max} aria-label={`Add one ${label}`} onClick={() => set(current + step)}>
            <PlusIcon />
          </button>
        </>
      )}
      <span style={hidden} aria-live="polite" aria-atomic="true">
        {said}
      </span>
    </div>
  );
  if (!showLabel) return stepper;
  return (
    <div className="sui-field">
      <span id={id} className="sui-field-label">
        {label}
      </span>
      {stepper}
    </div>
  );
}
