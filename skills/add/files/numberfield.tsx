"use client";

import { Field as BaseField } from "@base-ui/react/field";
import { NumberField as BaseNumberField } from "@base-ui/react/number-field";
import type { ReactNode } from "react";
import { cx } from "./lib";
import { useLocale } from "./provider";
import { ChevronDownIcon, ChevronUpIcon, MinusIcon, PlusIcon } from "./icon-set";

export interface NumberFieldProps {
  /** Drag it sideways to change the value. */
  label?: ReactNode;
  description?: ReactNode;
  /** Shown when invalid. */
  error?: ReactNode;
  invalid?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  value?: number | null;
  defaultValue?: number;
  onValueChange?: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  smallStep?: number;
  largeStep?: number;
  format?: Intl.NumberFormatOptions;
  locale?: Intl.LocalesArgument;
  name?: string;
  placeholder?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  /** Names the field when there is no visible label. */
  "aria-label"?: string;
}

/** A number with steppers, arrow keys and a label that scrubs the value; the steppers follow the influence. */
export function NumberField({
  label,
  description,
  error,
  invalid,
  disabled,
  size = "md",
  className,
  placeholder,
  "aria-label": ariaLabel,
  locale: ownLocale,
  ...root
}: NumberFieldProps) {
  const fallback = useLocale();
  return (
    <BaseField.Root className={cx("sui-field", className)} invalid={invalid} disabled={disabled}>
      <BaseNumberField.Root className="sui-numberfield" data-size={size} disabled={disabled} locale={ownLocale ?? fallback} {...root}>
        {label != null && (
          <BaseNumberField.ScrubArea className="sui-numberfield-scrub">
            <BaseField.Label className="sui-field-label">{label}</BaseField.Label>
            <BaseNumberField.ScrubAreaCursor className="sui-numberfield-cursor">
              <svg width="26" height="14" viewBox="0 0 24 14" fill="currentColor" stroke="var(--sui-surface)" aria-hidden="true">
                <path d="M19.5 5.5L6.5 5.5V2L1 7l5.5 5V8.5h13V12L25 7l-5.5-5v3.5z" />
              </svg>
            </BaseNumberField.ScrubAreaCursor>
          </BaseNumberField.ScrubArea>
        )}
        <BaseNumberField.Group className="sui-numberfield-box">
          <BaseNumberField.Input className="sui-numberfield-control" placeholder={placeholder} aria-label={ariaLabel} />
          <div className="sui-numberfield-steppers">
            <BaseNumberField.Increment className="sui-numberfield-step" aria-label="Increase">
              <PlusIcon className="sui-numberfield-sign" />
              <ChevronUpIcon className="sui-numberfield-chevron" />
            </BaseNumberField.Increment>
            <BaseNumberField.Decrement className="sui-numberfield-step" aria-label="Decrease">
              <MinusIcon className="sui-numberfield-sign" />
              <ChevronDownIcon className="sui-numberfield-chevron" />
            </BaseNumberField.Decrement>
          </div>
        </BaseNumberField.Group>
      </BaseNumberField.Root>
      {description != null && <BaseField.Description className="sui-field-description">{description}</BaseField.Description>}
      {error != null && (
        <BaseField.Error className="sui-field-error" match={invalid ? true : undefined}>
          {error}
        </BaseField.Error>
      )}
    </BaseField.Root>
  );
}
