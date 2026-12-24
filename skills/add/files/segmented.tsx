"use client";

import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup as BaseToggleGroup } from "@base-ui/react/toggle-group";
import { type ReactNode, useState } from "react";
import { cx } from "./lib";
import { CheckIcon } from "./icon-set";

export interface ToggleGroupItem {
  value: string;
  label: ReactNode;
  icon?: ReactNode;
  /** Required when label is not text, such as an icon-only item. */
  "aria-label"?: string;
  disabled?: boolean;
}

export interface ToggleGroupProps {
  items: ToggleGroupItem[];
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  /** Several items can be pressed. */
  multiple?: boolean;
  /** In single mode, pressing the pressed item clears it. Default false: a segmented control always keeps one. */
  deselectable?: boolean;
  disabled?: boolean;
  orientation?: "horizontal" | "vertical";
  /** What the group chooses, e.g. "View". */
  "aria-label"?: string;
  "aria-labelledby"?: string;
  className?: string;
}

/**
 * A segmented control or a row of toggle buttons, as the influence draws it. Single choice by default; multiple for
 * formatting-style toggles. Base UI ToggleGroup brings the roving focus, arrow keys and aria-pressed.
 */
export function ToggleGroup({ items, value, defaultValue, onValueChange, multiple = false, deselectable = false, className, ...props }: ToggleGroupProps) {
  const [inner, setInner] = useState<string[]>(defaultValue ?? (multiple ? [] : items.slice(0, 1).map((i) => i.value)));
  const current = value ?? inner;
  const change = (next: string[]) => {
    // A segmented control keeps one choice: pressing the chosen item again changes nothing.
    if (!multiple && !deselectable && next.length === 0) return;
    if (value === undefined) setInner(next);
    onValueChange?.(next);
  };
  return (
    <BaseToggleGroup className={cx("sui-segmented", className)} value={current} onValueChange={change} multiple={multiple} {...props}>
      {items.map((item) => {
        const on = current.includes(item.value);
        const sel = on ? "" : undefined;
        return (
          <Toggle key={item.value} value={item.value} disabled={item.disabled} aria-label={item["aria-label"]} className="sui-segmented-item" data-selected={sel}>
            <span className="sui-segmented-check" data-selected={sel} aria-hidden="true">
              <CheckIcon />
            </span>
            {item.icon}
            {item.label}
          </Toggle>
        );
      })}
    </BaseToggleGroup>
  );
}
