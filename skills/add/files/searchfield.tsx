"use client";

import { type InputHTMLAttributes, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cx } from "./lib";
import { CloseIcon, SearchIcon } from "./icon-set";

export interface SearchFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "defaultValue" | "onChange" | "size" | "type" | "className"> {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Enter in the field. */
  onSearch?: (value: string) => void;
  /** "/" or "mod+K": pressing it anywhere on the page focuses the field. The hint shows while the field is empty. */
  shortcut?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const mac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

const never = () => () => {};

/** The shortcut as people read it (⌘K on Apple, Ctrl K elsewhere) and as aria-keyshortcuts wants it. */
function parse(shortcut: string, apple: boolean) {
  const parts = shortcut.split("+");
  const key = parts.pop()!;
  const mod = parts.some((p) => p.toLowerCase() === "mod");
  const label = mod ? (apple ? `⌘${key.toUpperCase()}` : `Ctrl ${key.toUpperCase()}`) : key;
  const aria = mod ? `${apple ? "Meta" : "Control"}+${key.toUpperCase()}` : key;
  return { key: key.toLowerCase(), mod, label, aria };
}

/** Typing into another field never triggers a single-key shortcut such as "/". */
const typing = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

/** A search box with a magnifier, a clear button, Escape to clear, and an optional focusing shortcut. */
export function SearchField({
  value: valueProp,
  defaultValue = "",
  onValueChange,
  onSearch,
  shortcut,
  size = "md",
  className,
  disabled,
  placeholder = "Search",
  "aria-label": ariaLabel = "Search",
  onKeyDown,
  ...rest
}: SearchFieldProps) {
  const ref = useRef<HTMLInputElement>(null);
  const [own, setOwn] = useState(defaultValue);
  const value = valueProp ?? own;
  const setValue = (next: string) => {
    if (valueProp === undefined) setOwn(next);
    onValueChange?.(next);
  };
  // A server cannot know the keyboard, so it writes Ctrl and the browser corrects it.
  const apple = useSyncExternalStore(never, mac, () => false);
  const keys = shortcut ? parse(shortcut, apple) : null;

  useEffect(() => {
    if (!keys || disabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== keys.key || e.altKey) return;
      if (keys.mod ? !(e.metaKey || e.ctrlKey) : e.metaKey || e.ctrlKey || typing(e.target)) return;
      e.preventDefault();
      ref.current?.focus();
      ref.current?.select();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [keys?.key, keys?.mod, disabled]);

  return (
    <div
      className={cx("sui-searchfield", className)}
      data-size={size}
      data-disabled={disabled ? "" : undefined}
      onMouseDown={(e) => {
        // A press anywhere in the box but the clear button puts the caret in the text.
        if (e.target !== ref.current && !(e.target as Element).closest("button")) e.preventDefault(), ref.current?.focus();
      }}
    >
      <SearchIcon className="sui-searchfield-icon" />
      <input
        ref={ref}
        type="text"
        role="searchbox"
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
        className="sui-searchfield-control"
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-keyshortcuts={keys?.aria}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (e.defaultPrevented) return;
          if (e.key === "Enter") onSearch?.(value);
          // The first Escape clears; with nothing left to clear it goes on to the page (a dialog closes, say).
          if (e.key === "Escape" && value) e.preventDefault(), e.stopPropagation(), setValue("");
        }}
        {...rest}
      />
      {value && !disabled ? (
        <button type="button" className="sui-searchfield-clear" aria-label="Clear search" onClick={() => (setValue(""), ref.current?.focus())}>
          <CloseIcon />
        </button>
      ) : (
        keys && (
          <kbd className="sui-searchfield-kbd" aria-hidden="true">
            {keys.label}
          </kbd>
        )
      )}
    </div>
  );
}
