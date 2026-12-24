"use client";

import { Select as BaseSelect } from "@base-ui/react/select";
import type { ReactNode } from "react";
import { CheckIcon, ChevronDownIcon, ChevronsUpDownIcon } from "./icon-set";
import { useSansa } from "./provider";

export interface AddonOption {
  value: string;
  /** Shown in the list. */
  label: ReactNode;
  /** Shown in the trigger; the label when absent. */
  short?: ReactNode;
}

/**
 * A picker joined to a field box (a currency, a country). It is the Select, with the same trigger and list classes
 * and the same Apple placement, and shows a short form of the choice in the trigger and the full one in the list.
 */
export function AddonSelect({
  className,
  options,
  value,
  onValueChange,
  label,
  size,
  disabled,
}: {
  className: string;
  options: AddonOption[];
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  size: "sm" | "md" | "lg";
  disabled?: boolean;
}) {
  const { container, behavior } = useSansa();
  const over = behavior.selectOverTrigger ?? false;
  const chosen = options.find((o) => o.value === value);
  return (
    <BaseSelect.Root items={options.map((o) => ({ value: o.value, label: o.short ?? o.label }))} value={value} onValueChange={(v) => v != null && onValueChange(v as string)} disabled={disabled}>
      <BaseSelect.Trigger className={`sui-input sui-select ${className}`} data-size={size} aria-label={label}>
        <BaseSelect.Value className="sui-select-value">{() => chosen?.short ?? chosen?.label}</BaseSelect.Value>
        <BaseSelect.Icon className="sui-select-icon">{over ? <ChevronsUpDownIcon /> : <ChevronDownIcon />}</BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal container={container}>
        <BaseSelect.Positioner className="sui-menu-positioner" alignItemWithTrigger={over} sideOffset={over ? 0 : 6} collisionPadding={8}>
          <BaseSelect.Popup className="sui-menu" style={{ maxHeight: "min(320px, var(--available-height))" }}>
            <BaseSelect.List>
              {options.map((o) => (
                <BaseSelect.Item key={o.value} value={o.value} className="sui-menu-item">
                  <BaseSelect.ItemText className="sui-menu-text">{o.label}</BaseSelect.ItemText>
                  <BaseSelect.ItemIndicator className="sui-menu-check" keepMounted>
                    <CheckIcon />
                  </BaseSelect.ItemIndicator>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}

/** Puts the caret after the n-th character that `keep` accepts, or at the end. */
export function caretAfter(text: string, n: number, keep: (ch: string) => boolean) {
  if (n <= 0) {
    // Before the first kept character, after any literal that leads (a currency sign, a bracket).
    let i = 0;
    while (i < text.length && !keep(text[i]!)) i++;
    return i;
  }
  let seen = 0;
  for (let i = 0; i < text.length; i++) {
    if (keep(text[i]!) && ++seen === n) return i + 1;
  }
  return text.length;
}
