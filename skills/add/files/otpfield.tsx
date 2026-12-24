"use client";

import { DirectionProvider } from "@base-ui/react/direction-provider";
import { Field as BaseField } from "@base-ui/react/field";
import { OTPField as BaseOTPField } from "@base-ui/react/otp-field";
import type { ReactNode } from "react";
import { cx } from "./lib";

export interface OTPFieldProps {
  label?: ReactNode;
  description?: ReactNode;
  /** Shown when invalid. */
  error?: ReactNode;
  invalid?: boolean;
  disabled?: boolean;
  /** Number of cells. */
  length?: number;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Once every cell is filled, typed or pasted. */
  onComplete?: (value: string) => void;
  validationType?: "numeric" | "alpha" | "alphanumeric";
  /** Submits the owning form once the code is complete. */
  autoSubmit?: boolean;
  name?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/** A one-time code, one cell per character, in the influence's own field cells. */
export function OTPField({ label, description, error, invalid, disabled, length = 6, onComplete, size = "md", className, ...root }: OTPFieldProps) {
  return (
    <BaseField.Root className="sui-field" invalid={invalid} disabled={disabled}>
      <div className={cx("sui-otpfield", className)} data-size={size}>
        {label != null && <BaseField.Label className="sui-field-label">{label}</BaseField.Label>}
        {/* A code reads left to right in right-to-left pages too, cells and arrow keys alike. */}
        <DirectionProvider direction="ltr">
          <BaseOTPField.Root className="sui-otpfield-group" dir="ltr" length={length} disabled={disabled} onValueComplete={onComplete ? (v) => onComplete(v) : undefined} {...root}>
            {Array.from({ length }, (_, i) => (
              // The first cell takes the field's label; the rest say where they are.
              <BaseOTPField.Input key={i} className="sui-otpfield-cell" aria-label={i === 0 && label != null ? undefined : `Character ${i + 1} of ${length}`} />
            ))}
          </BaseOTPField.Root>
        </DirectionProvider>
      </div>
      {description != null && <BaseField.Description className="sui-field-description">{description}</BaseField.Description>}
      {error != null && (
        <BaseField.Error className="sui-field-error" match={invalid ? true : undefined}>
          {error}
        </BaseField.Error>
      )}
    </BaseField.Root>
  );
}
