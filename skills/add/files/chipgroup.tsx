"use client";

import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import { CheckboxGroup as BaseCheckboxGroup } from "@base-ui/react/checkbox-group";
import { Radio as BaseRadio } from "@base-ui/react/radio";
import { RadioGroup as BaseRadioGroup } from "@base-ui/react/radio-group";
import { type ReactElement, type ReactNode, useId, useState } from "react";
import { cx } from "./lib";
import { CheckIcon } from "./icon-set";

export interface ChipItem {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}

interface Common {
  items: ChipItem[];
  /** The visible name of the group, above it, as on a text field. */
  label?: ReactNode;
  /** Names the group when it has no visible label. */
  "aria-label"?: string;
  disabled?: boolean;
  className?: string;
}

export interface FilterChipsProps extends Common {
  type?: "filter";
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
}

export interface ChoiceChipsProps extends Common {
  type: "choice";
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string) => void;
}

/** The group needs a name: a `label` everyone sees, or an `aria-label`. */
export type ChipGroupProps = (FilterChipsProps | ChoiceChipsProps) & ({ label: ReactNode } | { "aria-label": string });

const check = (on: boolean) => (
  <CheckIcon className="sui-chipgroup-check" data-checked={on ? "" : undefined} />
);

/** The group under its label, when it has one. */
function Labelled({ label, children }: { label: ReactNode; children: (id: string | undefined) => ReactElement }) {
  const id = useId();
  if (label == null) return children(undefined);
  return (
    <div className="sui-field">
      <span id={id} className="sui-field-label">
        {label}
      </span>
      {children(id)}
    </div>
  );
}

/** Chips that filter (choose several; checkboxes) or choose one (a radio group). */
export function ChipGroup(props: ChipGroupProps) {
  return <Labelled label={props.label}>{(id) => (props.type === "choice" ? <ChoiceChips {...props} labelledBy={id} /> : <FilterChips {...props} labelledBy={id} />)}</Labelled>;
}

function FilterChips({ items, value: valueProp, defaultValue = [], onValueChange, disabled, className, "aria-label": label, labelledBy }: FilterChipsProps & { labelledBy?: string }) {
  const [own, setOwn] = useState(defaultValue);
  const value = valueProp ?? own;
  return (
    <BaseCheckboxGroup
      className={cx("sui-chipgroup", className)}
      aria-label={label}
      aria-labelledby={labelledBy}
      value={value}
      onValueChange={(next: string[]) => {
        if (valueProp === undefined) setOwn(next);
        onValueChange?.(next);
      }}
      disabled={disabled}
    >
      {items.map((item) => {
        const on = value.includes(item.value);
        return (
          <BaseCheckbox.Root key={item.value} value={item.value} name={item.value} className="sui-chipgroup-chip" disabled={item.disabled} nativeButton render={<button type="button" />}>
            {check(on)}
            <span className="sui-chipgroup-label">{item.label}</span>
          </BaseCheckbox.Root>
        );
      })}
    </BaseCheckboxGroup>
  );
}

function ChoiceChips({ items, value: valueProp, defaultValue = null, onValueChange, disabled, className, "aria-label": label, labelledBy }: ChoiceChipsProps & { labelledBy?: string }) {
  const [own, setOwn] = useState(defaultValue);
  const value = valueProp !== undefined ? valueProp : own;
  return (
    <BaseRadioGroup
      className={cx("sui-chipgroup", className)}
      aria-label={label}
      aria-labelledby={labelledBy}
      value={value}
      onValueChange={(next) => {
        if (valueProp === undefined) setOwn(next as string);
        onValueChange?.(next as string);
      }}
      disabled={disabled}
    >
      {items.map((item) => (
        <BaseRadio.Root key={item.value} value={item.value} className="sui-chipgroup-chip" disabled={item.disabled} nativeButton render={<button type="button" />}>
          {check(item.value === value)}
          <span className="sui-chipgroup-label">{item.label}</span>
        </BaseRadio.Root>
      ))}
    </BaseRadioGroup>
  );
}
