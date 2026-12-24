"use client";

import { type ComponentProps, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { cx } from "./lib";
import { Button } from "./button";
import { announce, Swap } from "./swap";

export interface ConfirmButtonProps extends Omit<ComponentProps<typeof Button>, "variant" | "onClick"> {
  /** The action's label, e.g. "Delete". */
  children: ReactNode;
  /** Shown after the first press. */
  confirmLabel?: ReactNode;
  /** Runs on the second press. */
  onConfirm: () => void;
  /** Milliseconds before it returns by itself. */
  timeout?: number;
  /** Read out when it arms. */
  armedHint?: string;
  /** Read out when it returns without acting. */
  cancelledHint?: string;
  icon?: ReactNode;
}

/**
 * A destructive button that asks inline: the first press shows "Sure?" in the influence's strongest danger look,
 * the second press runs onConfirm. It disarms after `timeout`, on Escape, and when focus leaves it.
 */
export function ConfirmButton({
  children, confirmLabel = "Sure?", onConfirm, timeout = 3000, armedHint = "Press again to confirm", cancelledHint = "Cancelled", icon,
  className, onKeyDown, onBlur, ...props
}: ConfirmButtonProps) {
  const [armed, setArmed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const id = useId();
  useEffect(() => () => clearTimeout(timer.current), []);

  const disarm = (say: boolean) => {
    clearTimeout(timer.current);
    setArmed(false);
    if (say) announce(cancelledHint);
  };

  return (
    <Button
      variant="secondary"
      className={cx("sui-confirmbutton", className)}
      data-state={armed ? "armed" : "idle"}
      aria-labelledby={`${id}-label`}
      aria-describedby={armed ? `${id}-hint` : undefined}
      onClick={() => {
        if (armed) {
          disarm(false);
          onConfirm();
          return;
        }
        setArmed(true);
        announce(armedHint);
        timer.current = setTimeout(() => disarm(true), timeout);
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (armed && e.key === "Escape") {
          // Escape is ours while armed, so a surrounding dialog does not close too.
          e.stopPropagation();
          disarm(true);
        }
      }}
      onBlur={(e) => {
        onBlur?.(e);
        if (armed) disarm(true);
      }}
      {...props}
    >
      <Swap
        id={`${id}-label`}
        state={armed ? "armed" : "idle"}
        states={{
          idle: (
            <>
              {icon}
              {children}
            </>
          ),
          armed: (
            <>
              {icon}
              {confirmLabel}
            </>
          ),
        }}
      />
      <span id={`${id}-hint`} hidden>
        {armedHint}
      </span>
    </Button>
  );
}
