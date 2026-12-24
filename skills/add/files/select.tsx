"use client";

import { Select as BaseSelect } from "@base-ui/react/select";
import { type ReactNode, useRef, useState } from "react";
import { cx } from "./lib";
import { CheckIcon, ChevronDownIcon, ChevronsUpDownIcon } from "./icon-set";
import { useSansa } from "./provider";

export interface SelectProps {
  /** `description` adds a quieter line under the option's label, in the list only; the trigger shows the label. */
  items: { value: string; label: ReactNode; description?: ReactNode; disabled?: boolean }[];
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null) => void;
  placeholder?: ReactNode;
  size?: "sm" | "md" | "lg";
  /** As wide as the chosen label, for toolbars and rows. Without it the select fills its container, as text fields do. */
  fit?: boolean;
  disabled?: boolean;
  name?: string;
  className?: string;
  "aria-label"?: string;
  /** The id of the text that names it, when it is not in a Field. */
  "aria-labelledby"?: string;
}

/**
 * The column of the page the trigger is in: the nearest element around it with room for a list. A list wider than its
 * trigger opens from the trigger's start, and from its end where it would hang out of this column. The 8px on each side
 * are what the list keeps from a window's edge; the column needs none.
 */
function columnOf(trigger: HTMLElement | null) {
  for (let el = trigger?.parentElement; el; el = el.parentElement) {
    const box = el.getBoundingClientRect();
    if (box.width >= 280) return { x: box.left - 8, y: -1e5, width: box.width + 16, height: 2e5 };
  }
  return undefined;
}

/**
 * Picks one value. The trigger matches text fields and the list matches menus. On Apple the list opens over the
 * trigger with the chosen row aligned to it; elsewhere it drops below.
 */
export function Select({ items, placeholder, size = "md", fit, className, "aria-label": label, "aria-labelledby": labelledBy, value, defaultValue, onValueChange, disabled, name }: SelectProps) {
  const { container, behavior } = useSansa();
  const over = behavior.selectOverTrigger ?? false;
  const trigger = useRef<HTMLButtonElement>(null);
  const [column, setColumn] = useState<ReturnType<typeof columnOf>>();
  return (
    <BaseSelect.Root items={items} value={value} defaultValue={defaultValue} onValueChange={(v) => onValueChange?.(v as string | null)} disabled={disabled} name={name} onOpenChange={(open) => open && fit && setColumn(columnOf(trigger.current))}>
      <BaseSelect.Trigger ref={trigger} className={cx("sui-input sui-select", className)} data-size={size} data-fit={fit || undefined} aria-label={label} {...(labelledBy ? { "aria-labelledby": labelledBy } : undefined)}>
        <BaseSelect.Value className="sui-select-value" placeholder={placeholder} />
        <BaseSelect.Icon className="sui-select-icon">{over ? <ChevronsUpDownIcon /> : <ChevronDownIcon />}</BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal container={container}>
        <BaseSelect.Positioner className="sui-menu-positioner" align="start" alignItemWithTrigger={over} collisionBoundary={column} sideOffset={over ? 0 : 6} collisionPadding={8}>
          <BaseSelect.Popup className="sui-menu">
            <BaseSelect.List>
              {items.map((item) => (
                <BaseSelect.Item key={item.value} value={item.value} disabled={item.disabled} className="sui-menu-item">
                  {item.description ? (
                    <span className="sui-menu-detail">
                      <BaseSelect.ItemText className="sui-menu-text">{item.label}</BaseSelect.ItemText>
                      <span className="sui-menu-description">{item.description}</span>
                    </span>
                  ) : (
                    <BaseSelect.ItemText className="sui-menu-text">{item.label}</BaseSelect.ItemText>
                  )}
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
