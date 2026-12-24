"use client";

import { behaviorDefaults } from "./behavior";
import { type ComponentProps, useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon } from "./icon-set";
import { cx } from "./lib";
import { Button } from "./button";
import { useSansa } from "./provider";
import { announce, Swap } from "./swap";

export interface CopyButtonProps extends Omit<ComponentProps<typeof Button>, "value" | "children" | "onCopy"> {
  /** What to copy, or a function that returns it at press time. */
  value: string | (() => string);
  /** The accessible name, and the text shown with showLabel. */
  label?: string;
  /** Announced, and shown with showLabel, after copying. */
  copiedLabel?: string;
  /** Announced when the clipboard refuses. */
  failedLabel?: string;
  /** Shows the label beside the icon. Without it the button is icon-only. */
  showLabel?: boolean;
  onCopy?: (value: string) => void;
  /** Milliseconds before the check returns to the copy icon; defaults to the influence's own delay. */
  resetAfter?: number;
}

/**
 * Copies a value. The icon swaps to a check through the influence's swap motion, a polite live region says
 * "Copied", and the button returns after the influence's delay. Its name stays "Copy" throughout.
 */
export function CopyButton({ value, label = "Copy", copiedLabel = "Copied", failedLabel = "Copy failed", showLabel = false, onCopy, resetAfter, variant = "ghost", size = "sm", className, onClick, ...props }: CopyButtonProps) {
  const { behavior } = useSansa();
  const [state, setState] = useState<"idle" | "copied">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    const text = typeof value === "function" ? value() : value;
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
      announce(copiedLabel);
      onCopy?.(text);
    } catch {
      setState("idle");
      announce(failedLabel);
      return;
    }
    timer.current = setTimeout(() => setState("idle"), resetAfter ?? behavior.copyResetDelay ?? behaviorDefaults.copyResetDelay);
  };

  return (
    <Button
      variant={variant}
      size={size}
      aria-label={showLabel && state === "copied" ? copiedLabel : label}
      className={cx("sui-copybutton", !showLabel && "sui-swap-square", className)}
      data-selected={state === "copied" ? "" : undefined}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented) void copy();
      }}
      {...props}
    >
      <Swap
        state={state}
        states={{
          idle: (
            <>
              <CopyIcon />
              {showLabel && label}
            </>
          ),
          copied: (
            <>
              <span className="sui-copybutton-check" style={{ display: "inline-flex" }}>
                <CheckIcon />
              </span>
              {showLabel && copiedLabel}
            </>
          ),
        }}
      />
    </Button>
  );
}
