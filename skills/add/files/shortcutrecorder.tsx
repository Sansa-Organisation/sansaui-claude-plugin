"use client";

import { Field as BaseField } from "@base-ui/react/field";
import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from "react";
import { cx } from "./lib";
import { Kbd } from "./kbd";
import { useSansa } from "./provider";
import { CloseIcon } from "./icon-set";

export interface ShortcutRecorderProps {
  label?: ReactNode;
  description?: ReactNode;
  /** Shown when invalid. */
  error?: ReactNode;
  invalid?: boolean;
  disabled?: boolean;
  /** e.g. ["mod", "shift", "k"]; mod is ⌘ on Apple platforms and Ctrl elsewhere. */
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (keys: string[]) => void;
  /** Plain keys (no Ctrl, Alt or ⌘) other than F1–F24 are not recorded. Default true. */
  requireModifier?: boolean;
  placeholder?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  "aria-label"?: string;
}

const modifierKeys = new Set(["Shift", "Control", "Alt", "Meta", "OS", "AltGraph", "CapsLock", "Fn", "FnLock", "Hyper", "Super"]);

/** The key itself, from its physical position for letters and digits, so Option+K is "k" and not "˚". */
function keyOf(e: KeyboardEvent) {
  if (/^Key[A-Z]$/.test(e.code)) return e.code.slice(3).toLowerCase();
  if (/^Digit\d$/.test(e.code)) return e.code.slice(5);
  if (e.key === " ") return "space";
  return e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
}

/** The modifiers held, named so that mod is the platform's main one (⌘ on Apple, Ctrl elsewhere). */
function modsOf(e: { ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean }, apple: boolean) {
  const mods: string[] = [];
  if (apple ? e.ctrlKey : e.metaKey) mods.push(apple ? "ctrl" : "meta");
  if (e.altKey) mods.push("alt");
  if (e.shiftKey) mods.push("shift");
  if (apple ? e.metaKey : e.ctrlKey) mods.push("mod");
  return mods;
}

/** The shortcut in words, for screen readers and the status. */
function spoken(keys: string[], apple: boolean) {
  const names: Record<string, string> = { mod: apple ? "Command" : "Control", ctrl: "Control", meta: apple ? "Command" : "Windows", alt: apple ? "Option" : "Alt", shift: "Shift", space: "Space", escape: "Escape", enter: apple ? "Return" : "Enter" };
  return keys.map((k) => names[k] ?? (k.length === 1 ? k.toUpperCase() : k[0]!.toUpperCase() + k.slice(1))).join(" ");
}

/** Records a keyboard shortcut: focus it and press the keys. */
export function ShortcutRecorder({
  label,
  description,
  error,
  invalid,
  disabled,
  value: valueProp,
  defaultValue = [],
  onValueChange,
  requireModifier = true,
  placeholder = "Press a shortcut",
  size = "md",
  className,
  "aria-label": ariaLabel,
}: ShortcutRecorderProps) {
  const { platform } = useSansa();
  const apple = platform === "macos" || platform === "ios";
  const [own, setOwn] = useState(defaultValue);
  const keys = valueProp ?? own;
  const [held, setHeld] = useState<string[]>([]);
  const [recording, setRecording] = useState(false);
  const [said, setSaid] = useState("");
  const before = useRef<string[]>(keys);
  const box = useRef<HTMLDivElement>(null);
  const hintId = useId();

  const set = (next: string[]) => {
    if (valueProp === undefined) setOwn(next);
    onValueChange?.(next);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const plain = !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey;
    if (e.key === "Tab" && plain) return setHeld([]);
    if (plain && e.key === "Escape") {
      e.preventDefault();
      if (recording) e.stopPropagation(), set(before.current), setRecording(false), setHeld([]), setSaid("Recording cancelled");
      return;
    }
    if (plain && (e.key === "Backspace" || e.key === "Delete")) {
      e.preventDefault();
      set([]), setSaid("Shortcut cleared"), setRecording(true), setHeld([]);
      return;
    }
    if (!recording) {
      if (plain && (e.key === "Enter" || e.key === " ")) e.preventDefault(), (before.current = keys), setRecording(true), setSaid("Recording");
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const mods = modsOf(e, apple);
    if (modifierKeys.has(e.key)) return setHeld(mods);
    const key = keyOf(e);
    const fkey = /^f([1-9]|1\d|2[0-4])$/.test(key);
    const hasMod = e.ctrlKey || e.altKey || e.metaKey;
    if (requireModifier && !hasMod && !fkey) return setSaid(`Add ${apple ? "Command, Option or Control" : "Control or Alt"} to ${spoken([key], apple)}`);
    const next = [...mods, key];
    set(next);
    setHeld([]);
    setRecording(false);
    setSaid(`Recorded ${spoken(next, apple)}`);
  };

  const shown = recording && held.length ? held : keys;
  const empty = shown.length === 0;
  return (
    <BaseField.Root className="sui-field" invalid={invalid} disabled={disabled}>
      <div className={cx("sui-shortcutrecorder", className)} data-size={size}>
        {label != null && (
          <span id={`${hintId}-label`} className="sui-field-label">
            {label}
          </span>
        )}
            <div
              ref={box}
              className="sui-shortcutrecorder-box"
              data-invalid={invalid ? "" : undefined}
              data-disabled={disabled ? "" : undefined}
              data-placeholder={empty ? "" : undefined}
              tabIndex={disabled ? -1 : 0}
              role="textbox"
              aria-readonly="true"
              aria-disabled={disabled || undefined}
              aria-invalid={invalid || undefined}
              aria-label={ariaLabel}
              aria-labelledby={label != null && !ariaLabel ? `${hintId}-label` : undefined}
              aria-describedby={[hintId, description != null && `${hintId}-desc`].filter(Boolean).join(" ")}
              onKeyDown={onKeyDown}
              onKeyUp={(e) => recording && setHeld(modsOf(e, apple))}
              onFocus={() => ((before.current = keys), setRecording(true), setHeld([]))}
              onBlur={() => (setRecording(false), setHeld([]))}
              onMouseDown={(e) => {
                if (!(e.target as Element).closest("button")) e.preventDefault(), box.current?.focus();
              }}
            >
              {empty ? (
                <span className="sui-shortcutrecorder-hint">{recording ? placeholder : "None"}</span>
              ) : (
                <span className="sui-shortcutrecorder-keys">
                  <Kbd keys={shown} />
                </span>
              )}
              {keys.length > 0 && !disabled && (
                <button
                  type="button"
                  tabIndex={-1}
                  className="sui-shortcutrecorder-clear"
                  aria-label="Clear shortcut"
                  onClick={() => (set([]), setSaid("Shortcut cleared"), box.current?.focus())}
                >
                  <CloseIcon />
                </button>
              )}
            </div>
        <span id={hintId} className="sui-shortcutrecorder-status">
          {keys.length ? `Shortcut ${spoken(keys, apple)}. ` : "No shortcut. "}
          Press keys to record, Escape to cancel, Backspace to clear.
        </span>
        <span className="sui-shortcutrecorder-status" role="status">
          {said}
        </span>
      </div>
      {description != null && (
        <p id={`${hintId}-desc`} className="sui-field-description">
          {description}
        </p>
      )}
      {error != null && (
        <BaseField.Error className="sui-field-error" match={invalid ? true : undefined}>
          {error}
        </BaseField.Error>
      )}
    </BaseField.Root>
  );
}
