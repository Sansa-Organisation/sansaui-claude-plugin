"use client";

import { Combobox as BaseCombobox } from "@base-ui/react/combobox";
import type { ReactNode } from "react";
import { cx } from "./lib";
import { CheckIcon, ChevronDownIcon, CloseIcon } from "./icon-set";
import { useSansa } from "./provider";

interface Item {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface ComboboxProps {
  items: Item[];
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null) => void;
  placeholder?: string;
  /** Shown when nothing matches what was typed. */
  emptyText?: ReactNode;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  name?: string;
  className?: string;
  "aria-label"?: string;
}

const byValue = (items: Item[], value: string | null | undefined) => (value == null ? value : (items.find((i) => i.value === value) ?? null));

/** Type to filter, then pick. The field is the influence's text field and the list is its menu. */
export function Combobox({ items, value, defaultValue, onValueChange, placeholder, emptyText = "No matches", size = "md", disabled, name, className, "aria-label": label }: ComboboxProps) {
  const { container } = useSansa();
  return (
    <BaseCombobox.Root
      items={items}
      itemToStringLabel={(item: Item) => item.label}
      itemToStringValue={(item: Item) => item.value}
      value={byValue(items, value)}
      defaultValue={byValue(items, defaultValue)}
      onValueChange={(item: Item | null) => onValueChange?.(item?.value ?? null)}
      disabled={disabled}
      name={name}
    >
      <div className={cx("sui-combobox", className)}>
        <BaseCombobox.Input className="sui-input" data-size={size} placeholder={placeholder} aria-label={label} style={{ paddingInlineEnd: 64 }} />
        <div className="sui-combobox-actions">
          <BaseCombobox.Clear className="sui-combobox-action" aria-label="Clear">
            <CloseIcon />
          </BaseCombobox.Clear>
          <BaseCombobox.Trigger className="sui-combobox-action" aria-label="Show options">
            <ChevronDownIcon />
          </BaseCombobox.Trigger>
        </div>
      </div>
      <BaseCombobox.Portal container={container}>
        <BaseCombobox.Positioner className="sui-menu-positioner" sideOffset={6} collisionPadding={8}>
          <BaseCombobox.Popup className="sui-menu" style={{ width: "var(--anchor-width)", maxHeight: "min(320px, var(--available-height))", overflowY: "auto" }}>
            <BaseCombobox.Empty className="sui-combobox-empty">{emptyText}</BaseCombobox.Empty>
            <BaseCombobox.List>
              {(item: Item) => (
                <BaseCombobox.Item key={item.value} value={item} disabled={item.disabled} className="sui-menu-item">
                  <span className="sui-menu-text">{item.label}</span>
                  <BaseCombobox.ItemIndicator className="sui-menu-check" keepMounted>
                    <CheckIcon />
                  </BaseCombobox.ItemIndicator>
                </BaseCombobox.Item>
              )}
            </BaseCombobox.List>
          </BaseCombobox.Popup>
        </BaseCombobox.Positioner>
      </BaseCombobox.Portal>
    </BaseCombobox.Root>
  );
}
