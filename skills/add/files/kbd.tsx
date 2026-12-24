"use client";

import { type HTMLAttributes, type ReactNode } from "react";
import { cx } from "./lib";
import { useSansa } from "./provider";

type Names = { short: string; full: string };

/** Key names for Apple platforms (glyphs) and the rest (words). Screen readers get the full name. */
function keyName(key: string, apple: boolean): Names {
  const k = key.toLowerCase();
  const both: Record<string, Names> = {
    shift: { short: apple ? "⇧" : "Shift", full: "Shift" },
    enter: { short: apple ? "↩" : "Enter", full: apple ? "Return" : "Enter" },
    escape: { short: "Esc", full: "Escape" },
    esc: { short: "Esc", full: "Escape" },
    tab: { short: apple ? "⇥" : "Tab", full: "Tab" },
    backspace: { short: apple ? "⌫" : "Backspace", full: apple ? "Delete" : "Backspace" },
    delete: { short: apple ? "⌦" : "Del", full: apple ? "Forward Delete" : "Delete" },
    space: { short: "Space", full: "Space" },
    arrowup: { short: "↑", full: "Up Arrow" },
    arrowdown: { short: "↓", full: "Down Arrow" },
    arrowleft: { short: "←", full: "Left Arrow" },
    arrowright: { short: "→", full: "Right Arrow" },
    up: { short: "↑", full: "Up Arrow" },
    down: { short: "↓", full: "Down Arrow" },
    left: { short: "←", full: "Left Arrow" },
    right: { short: "→", full: "Right Arrow" },
  };
  if (k === "mod") return apple ? { short: "⌘", full: "Command" } : { short: "Ctrl", full: "Control" };
  if (k === "meta" || k === "cmd" || k === "command") return apple ? { short: "⌘", full: "Command" } : { short: "Win", full: "Windows" };
  if (k === "ctrl" || k === "control") return apple ? { short: "⌃", full: "Control" } : { short: "Ctrl", full: "Control" };
  if (k === "alt" || k === "option") return apple ? { short: "⌥", full: "Option" } : { short: "Alt", full: "Alt" };
  if (both[k]) return both[k];
  const label = key.length === 1 ? key.toUpperCase() : key[0]!.toUpperCase() + key.slice(1);
  return { short: label, full: label };
}

/** Apple lists modifiers in a fixed order: Control, Option, Shift, Command. */
const appleOrder = ["ctrl", "control", "alt", "option", "shift", "mod", "meta", "cmd", "command"];
const rank = (k: string) => {
  const i = appleOrder.indexOf(k.toLowerCase());
  return i === -1 ? appleOrder.length : i;
};

export interface KbdProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** e.g. ["mod", "k"]. mod is ⌘ on Apple platforms and Ctrl elsewhere. */
  keys?: string[];
  /** A single literal key, instead of keys. */
  children?: ReactNode;
}

/** The keys that trigger an action, named for the platform the page runs on. */
export function Kbd({ keys, children, className, ...props }: KbdProps) {
  const { platform } = useSansa();
  const apple = platform === "macos" || platform === "ios";
  if (!keys) {
    return (
      <kbd className={cx("sui-kbd", className)} dir="ltr" {...props}>
        <kbd className="sui-kbd-key">{children}</kbd>
      </kbd>
    );
  }
  const ordered = apple ? [...keys].sort((a, b) => rank(a) - rank(b)) : keys;
  const names = ordered.map((k) => keyName(k, apple));
  return (
    <kbd className={cx("sui-kbd", className)} dir="ltr" {...props}>
      {names.map((n, i) => (
        <kbd key={i} className="sui-kbd-key" aria-hidden="true">
          {n.short}
        </kbd>
      ))}
      <span className="sui-kbd-label">{names.map((n) => n.full).join(" ")}</span>
    </kbd>
  );
}
