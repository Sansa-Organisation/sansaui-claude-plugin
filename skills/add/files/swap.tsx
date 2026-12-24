"use client";

import { type ComponentProps, type CSSProperties, type ReactNode, useState, useSyncExternalStore } from "react";
import { cx } from "./lib";
import { Button } from "./button";

const REDUCE = "(prefers-reduced-motion: reduce)";

/** True when the user asks for less motion; state changes then happen with no transition. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(REDUCE);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(REDUCE).matches,
    () => false,
  );
}

let region: HTMLElement | null = null;
let clearTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * Moves focus to the block around a control that is about to leave, such as the Try again button of an error, so a
 * keyboard or screen reader user keeps their place instead of starting again from the top of the page.
 */
export function keepPlace(control: HTMLElement) {
  const block = control.closest<HTMLElement>("section") ?? control.closest<HTMLElement>(".sui-alert")?.parentElement;
  if (!block) return;
  if (!block.hasAttribute("tabindex")) {
    block.tabIndex = -1;
    block.style.outline = "none";
    block.addEventListener(
      "blur",
      () => {
        block.removeAttribute("tabindex");
        block.style.outline = "";
      },
      { once: true },
    );
  }
  block.focus({ preventScroll: true });
}

/**
 * Says a short status politely ("Copied", "Press again to confirm") through one shared live region. The region sits
 * outside every button, since a button's children are presentational and a live region inside one is not reliably
 * read.
 */
export function announce(message: string) {
  if (typeof document === "undefined") return;
  if (!region || !region.isConnected) {
    region = document.createElement("div");
    region.setAttribute("role", "status");
    region.setAttribute("aria-live", "polite");
    region.dataset.suiAnnouncer = "";
    Object.assign(region.style, { position: "absolute", width: "1px", height: "1px", padding: "0", margin: "-1px", overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap", border: "0" });
    document.body.appendChild(region);
  }
  const el = region;
  // Emptied first, so the same words are read again on a second press.
  el.textContent = "";
  clearTimeout(clearTimer);
  setTimeout(() => {
    el.textContent = message;
  }, 50);
  clearTimer = setTimeout(() => {
    el.textContent = "";
  }, 5000);
}

export interface SwapProps<K extends string> {
  /** Which state shows. */
  state: K;
  /** The content of every state, by key; all are laid in one cell so the size never jumps. */
  states: Record<K, ReactNode>;
  className?: string;
  id?: string;
}

/**
 * Cross-fades between states in one grid cell, with the influence's swap motion. Hidden states are aria-hidden;
 * under prefers-reduced-motion the switch is instant.
 */
export function Swap<K extends string>({ state, states, className, id }: SwapProps<K>) {
  const reduce = useReducedMotion();
  const still: CSSProperties | undefined = reduce ? { transition: "none" } : undefined;
  return (
    <span id={id} className={cx("sui-swap", className)}>
      {(Object.keys(states) as K[]).map((key) => (
        <span key={key} className="sui-swap-layer" data-selected={key === state ? "" : undefined} aria-hidden={key === state ? undefined : true} style={still}>
          {states[key]}
        </span>
      ))}
    </span>
  );
}

export interface SwapButtonState {
  /** The visible text, and the button's name in this state. */
  label: string;
  icon?: ReactNode;
}

export interface SwapButtonProps extends Omit<ComponentProps<typeof Button>, "children" | "onClick" | "onChange"> {
  /** Controlled state. */
  on?: boolean;
  defaultOn?: boolean;
  onChange?: (on: boolean) => void;
  /** What the button shows while off (Play, Follow) and while on (Pause, Following). */
  off: SwapButtonState;
  onState: SwapButtonState;
  /** Shows only the icon; the label becomes the accessible name. */
  iconOnly?: boolean;
  /**
   * "action" (default) changes the name with the state, as play and pause do. "toggle" keeps the off label as the
   * name and reports the state with aria-pressed, as a Follow button that shows "Following" does.
   */
  kind?: "action" | "toggle";
}

/**
 * A button whose icon and label change between two states (Play and Pause, Follow and Following) with the
 * influence's cross-fade. It keeps the size of its larger state, so nothing around it moves.
 */
export function SwapButton({ on, defaultOn = false, onChange, off, onState, iconOnly = false, kind = "action", className, variant = "secondary", size = "md", ...props }: SwapButtonProps) {
  const [inner, setInner] = useState(defaultOn);
  const current = on ?? inner;
  const shown = current ? onState : off;
  const name = kind === "toggle" ? off.label : shown.label;
  const face = (s: SwapButtonState) => (
    <>
      {s.icon}
      {!iconOnly && s.label}
    </>
  );
  return (
    <Button
      variant={variant}
      size={size}
      className={cx(iconOnly && "sui-swap-square", className)}
      aria-label={iconOnly || kind === "toggle" ? name : undefined}
      aria-pressed={kind === "toggle" ? current : undefined}
      data-selected={current ? "" : undefined}
      onClick={() => {
        if (on === undefined) setInner(!current);
        onChange?.(!current);
      }}
      {...props}
    >
      <Swap state={current ? "on" : "off"} states={{ off: face(off), on: face(onState) }} />
    </Button>
  );
}
