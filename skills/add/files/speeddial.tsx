"use client";

import { type CSSProperties, type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { PlusIcon } from "./icon-set";
import { cx } from "./lib";
import { Button } from "./button";
import { inlineStep, isRtl } from "./direction";
import { useReducedMotion } from "./swap";
import { Tooltip } from "./tooltip";

export interface ExpandingAction {
  label: string;
  icon: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}

export interface ExpandingButtonGroupProps {
  /** The trigger's name, e.g. "Create". */
  label: string;
  actions: ExpandingAction[];
  /** The trigger icon. It turns by the influence's angle while open; the default plus becomes a close mark. */
  icon?: ReactNode;
  direction?: "up" | "down" | "start" | "end";
  /** Shows the trigger's label beside its icon. */
  showLabel?: boolean;
  /** Shows actions as icon buttons with tooltips instead of labelled buttons. */
  iconOnly?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
  className?: string;
}

const NEXT: Record<string, Record<string, number>> = {
  up: { ArrowUp: 1, ArrowDown: -1 },
  down: { ArrowDown: 1, ArrowUp: -1 },
};

/**
 * One button that opens into a few related actions (Material's FAB menu, Ant Design's FloatButton.Group). A
 * disclosure: the trigger has aria-expanded and aria-controls; opened from the keyboard, focus moves to the first
 * action, arrows move between actions, and Escape, choosing an action, clicking outside or tabbing away close it.
 */
export function ExpandingButtonGroup({
  label, actions, icon, direction = "up", showLabel = false, iconOnly = false, open, defaultOpen = false, onOpenChange, variant = "primary", size = "md", className,
}: ExpandingButtonGroupProps) {
  const [inner, setInner] = useState(defaultOpen);
  const isOpen = open ?? inner;
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const focusFirst = useRef(false);
  const id = useId();
  const reduce = useReducedMotion();
  const still: CSSProperties | undefined = reduce ? { transition: "none" } : undefined;

  const setOpen = (next: boolean) => {
    if (open === undefined) setInner(next);
    onOpenChange?.(next);
  };

  const buttons = () => Array.from(list.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);

  // Opened from the keyboard: focus the first action once it is no longer inert.
  useEffect(() => {
    if (isOpen && focusFirst.current) {
      focusFirst.current = false;
      buttons()[0]?.focus();
    }
  }, [isOpen]);

  // A press anywhere else closes it.
  useEffect(() => {
    if (!isOpen) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  });

  // On the way down, or the tooltip would keep the first Escape for itself.
  const onEscape = (e: KeyboardEvent) => {
    if (!isOpen || e.key !== "Escape") return;
    e.stopPropagation();
    setOpen(false);
    trigger.current?.focus();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (!isOpen) return;
    const all = buttons();
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0 || !all.length) return;
    // Start and end follow the reading direction, and so do Left and Right: in right-to-left pages "end" opens left.
    const along = inlineStep(e.key, isRtl(root.current));
    const step = direction === "end" ? along || undefined : direction === "start" ? -along || undefined : NEXT[direction]?.[e.key];
    let to: number | undefined;
    if (step !== undefined) to = (at + step + all.length) % all.length;
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = all.length - 1;
    if (to !== undefined) {
      e.preventDefault();
      all[to]?.focus();
    }
  };

  const tipSide = direction === "up" || direction === "down" ? "inline-start" : "top";

  return (
    <div
      ref={root}
      className={cx("sui-speeddial", className)}
      data-direction={direction}
      onKeyDownCapture={onEscape} onKeyDown={onKeyDown}
      onBlur={(e) => {
        if (isOpen && !root.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <Button
        ref={trigger}
        variant={variant}
        size={size}
        className={cx("sui-speeddial-trigger", !showLabel && "sui-speeddial-square")}
        aria-label={showLabel ? undefined : label}
        aria-expanded={isOpen}
        aria-controls={`${id}-list`}
        data-open={isOpen ? "" : undefined}
        onClick={(e) => {
          focusFirst.current = !isOpen && e.detail === 0;
          setOpen(!isOpen);
        }}
      >
        <span className="sui-speeddial-icon" style={still}>
          {icon ?? <PlusIcon />}
        </span>
        {showLabel && label}
      </Button>
      <div ref={list} id={`${id}-list`} role="group" aria-label={label} className="sui-speeddial-list" data-open={isOpen ? "" : undefined} inert={!isOpen} style={iconOnly ? { alignItems: "center" } : undefined}>
        {actions.map((action, i) => {
          const button = (
            <Button
              key={action.label}
              variant="secondary"
              size={size}
              disabled={action.disabled}
              aria-label={iconOnly ? action.label : undefined}
              className={cx("sui-speeddial-action", iconOnly && "sui-speeddial-square")}
              data-open={isOpen ? "" : undefined}
              style={{ "--_i": i, "--_n": actions.length, ...still } as CSSProperties}
              onClick={() => {
                action.onClick();
                setOpen(false);
                trigger.current?.focus();
              }}
            >
              {action.icon}
              {!iconOnly && action.label}
            </Button>
          );
          return iconOnly ? (
            <Tooltip key={action.label} content={action.label} side={tipSide}>
              {button}
            </Tooltip>
          ) : (
            button
          );
        })}
      </div>
    </div>
  );
}
