"use client";

import { Combobox as BaseCombobox } from "@base-ui/react/combobox";
import { Field as BaseField } from "@base-ui/react/field";
import { type ReactNode, useId, useState } from "react";
import { cx } from "./lib";
import { CheckIcon, ChevronDownIcon, CloseIcon } from "./icon-set";
import { useSansa } from "./provider";

interface Item {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface MultiSelectProps {
  label?: ReactNode;
  description?: ReactNode;
  /** Shown when invalid. */
  error?: ReactNode;
  invalid?: boolean;
  disabled?: boolean;
  items: Item[];
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (values: string[]) => void;
  placeholder?: string;
  /** Shown when nothing matches what was typed. */
  emptyText?: ReactNode;
  name?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  "aria-label"?: string;
}

/** Several values from a list, shown as the tag input's tags in the field box; the list is the menu. */
export function MultiSelect({
  label,
  description,
  error,
  invalid,
  disabled,
  items,
  value: valueProp,
  defaultValue = [],
  onValueChange,
  placeholder,
  emptyText = "No matches",
  name,
  size = "md",
  className,
  "aria-label": ariaLabel,
}: MultiSelectProps) {
  const { container } = useSansa();
  const id = useId();
  const [own, setOwn] = useState(defaultValue);
  const values = valueProp ?? own;
  const chosen = values.map((v) => items.find((i) => i.value === v)).filter((i): i is Item => !!i);
  const [said, setSaid] = useState("");

  const setValues = (next: Item[]) => {
    const ids = next.map((i) => i.value);
    const added = next.find((i) => !values.includes(i.value));
    const removed = chosen.find((i) => !ids.includes(i.value));
    setSaid(added ? `${added.label} added, ${ids.length} selected` : removed ? `${removed.label} removed, ${ids.length} selected` : "");
    if (valueProp === undefined) setOwn(ids);
    onValueChange?.(ids);
  };

  return (
    <BaseField.Root className="sui-field" invalid={invalid} disabled={disabled}>
      <BaseCombobox.Root
        multiple
        autoHighlight
        items={items}
        itemToStringLabel={(item: Item) => item.label}
        itemToStringValue={(item: Item) => item.value}
        isItemEqualToValue={(a: Item, b: Item) => a.value === b.value}
        value={chosen}
        onValueChange={(next: Item[]) => setValues(next)}
        onOpenChange={(open, details) => {
          // Picking keeps the list open, so several values can be chosen in a row.
          if (!open && details.reason === "item-press") details.cancel();
        }}
        disabled={disabled}
        name={name}
      >
        <div className={cx("sui-multiselect", className)} data-size={size}>
          {label != null && (
            <BaseField.Label className="sui-field-label" htmlFor={id}>
              {label}
            </BaseField.Label>
          )}
          <BaseCombobox.InputGroup className="sui-multiselect-box" data-invalid={invalid ? "" : undefined} data-disabled={disabled ? "" : undefined}>
            <BaseCombobox.Chips className="sui-multiselect-chips" aria-label={chosen.length ? "Selected" : undefined}>
              {chosen.map((item) => (
                <BaseCombobox.Chip key={item.value} className="sui-taginput-tag sui-multiselect-chip" aria-label={item.label} aria-description="Press Backspace or Delete to remove">
                  <span className="sui-taginput-text">{item.label}</span>
                  {!disabled && (
                    <BaseCombobox.ChipRemove className="sui-taginput-remove" aria-label={`Remove ${item.label}`}>
                      <CloseIcon />
                    </BaseCombobox.ChipRemove>
                  )}
                </BaseCombobox.Chip>
              ))}
              <BaseCombobox.Input
                id={id}
                className="sui-multiselect-control"
                placeholder={chosen.length ? undefined : placeholder}
                aria-label={ariaLabel}
                aria-description={chosen.length ? `${chosen.length} selected. From the start of the input, press Left Arrow to reach them.` : undefined}
              />
            </BaseCombobox.Chips>
            <div className="sui-multiselect-actions">
              <BaseCombobox.Trigger className="sui-multiselect-action" aria-label="Show options">
                <ChevronDownIcon />
              </BaseCombobox.Trigger>
            </div>
          </BaseCombobox.InputGroup>
          <span className="sui-multiselect-status" role="status">
            {said}
          </span>
        </div>
        <BaseCombobox.Portal container={container}>
          <BaseCombobox.Positioner className="sui-menu-positioner" sideOffset={6} collisionPadding={8}>
            <BaseCombobox.Popup className="sui-menu" style={{ width: "var(--anchor-width)", maxHeight: "min(320px, var(--available-height))", overflowY: "auto" }}>
              <BaseCombobox.Empty className="sui-multiselect-empty">{emptyText}</BaseCombobox.Empty>
              <BaseCombobox.List>
                {(item: Item) => {
                  const on = values.includes(item.value);
                  return (
                    <BaseCombobox.Item key={item.value} value={item} disabled={item.disabled} className="sui-menu-item">
                      <span className="sui-checkbox sui-multiselect-mark" data-checked={on ? "" : undefined} aria-hidden="true">
                        <svg viewBox="0 0 16 16" className="sui-checkbox-indicator" data-checked={on ? "" : undefined}>
                          <path d="M3.5 8.5l3 3 6-7" pathLength={24} />
                        </svg>
                      </span>
                      <span className="sui-menu-text">{item.label}</span>
                      <BaseCombobox.ItemIndicator className="sui-menu-check sui-multiselect-check" keepMounted>
                        <CheckIcon />
                      </BaseCombobox.ItemIndicator>
                    </BaseCombobox.Item>
                  );
                }}
              </BaseCombobox.List>
            </BaseCombobox.Popup>
          </BaseCombobox.Positioner>
        </BaseCombobox.Portal>
      </BaseCombobox.Root>
      {description != null && <BaseField.Description className="sui-field-description">{description}</BaseField.Description>}
      {error != null && (
        <BaseField.Error className="sui-field-error" match={invalid ? true : undefined}>
          {error}
        </BaseField.Error>
      )}
    </BaseField.Root>
  );
}
