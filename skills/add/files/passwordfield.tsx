"use client";

import { Field as BaseField } from "@base-ui/react/field";
import { PasswordFieldPreview as BasePasswordField } from "@base-ui/react/password-field";
import { type ReactNode, useEffect, useState } from "react";
import { cx } from "./lib";
import { EyeIcon, EyeOffIcon } from "./icon-set";

export type PasswordStrength = 0 | 1 | 2 | 3 | 4;

export interface PasswordFieldProps {
  label?: ReactNode;
  description?: ReactNode;
  /** Shown when invalid. */
  error?: ReactNode;
  invalid?: boolean;
  disabled?: boolean;
  required?: boolean;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** A four-step meter under the box that names the strength in words. */
  showStrength?: boolean;
  /** Replaces the built-in estimate. 0 is empty, 1 weak, 4 strong. */
  strength?: (value: string) => PasswordStrength;
  /** "new-password" when choosing a password, so password managers offer to generate one. */
  autoComplete?: "current-password" | "new-password";
  name?: string;
  placeholder?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  "aria-label"?: string;
}

const words = ["", "Weak", "Fair", "Good", "Strong"] as const;
const levels = ["none", "weak", "fair", "good", "strong"] as const;

/** A rough estimate from length and variety. Pass `strength` to use a real estimator such as zxcvbn. */
export function estimateStrength(value: string): PasswordStrength {
  if (!value) return 0;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(value)).length;
  const score = (value.length >= 8 ? 1 : 0) + (value.length >= 12 ? 1 : 0) + (value.length >= 16 ? 1 : 0) + (kinds >= 3 ? 1 : 0) + (kinds === 4 ? 1 : 0);
  return Math.max(1, Math.min(4, score)) as PasswordStrength;
}

/** A password with a show and hide button and an optional strength meter, in the influence's own field box. */
export function PasswordField({
  label,
  description,
  error,
  invalid,
  disabled,
  required,
  value: valueProp,
  defaultValue = "",
  onValueChange,
  showStrength,
  strength = estimateStrength,
  autoComplete = "current-password",
  name,
  placeholder,
  size = "md",
  className,
  "aria-label": ariaLabel,
}: PasswordFieldProps) {
  const [own, setOwn] = useState(defaultValue);
  const value = valueProp ?? own;
  const level = showStrength ? strength(value) : 0;

  // The word is announced once typing pauses, not on every key.
  const [spoken, setSpoken] = useState("");
  useEffect(() => {
    if (!showStrength) return;
    const t = setTimeout(() => setSpoken(level ? `Password strength: ${words[level]}` : ""), 700);
    return () => clearTimeout(t);
  }, [level, showStrength]);

  return (
    <BaseField.Root className="sui-field" invalid={invalid} disabled={disabled}>
      <BasePasswordField.Root disabled={disabled}>
        <div className={cx("sui-passwordfield", className)} data-size={size} data-strength={levels[level]}>
          {label != null && <BaseField.Label className="sui-field-label">{label}</BaseField.Label>}
          <BasePasswordField.Group className="sui-passwordfield-box">
            <BasePasswordField.Input
              className="sui-passwordfield-control"
              value={value}
              onValueChange={(v) => (valueProp === undefined && setOwn(v), onValueChange?.(v))}
              autoComplete={autoComplete}
              name={name}
              required={required}
              placeholder={placeholder}
              aria-label={ariaLabel}
            />
            <BasePasswordField.Toggle className="sui-passwordfield-toggle" aria-label="Show password">
              <BasePasswordField.ToggleIndicator match="off" className="sui-passwordfield-eye">
                <EyeIcon size="100%" />
              </BasePasswordField.ToggleIndicator>
              <BasePasswordField.ToggleIndicator match="on" className="sui-passwordfield-eye-off">
                <EyeOffIcon size="100%" />
              </BasePasswordField.ToggleIndicator>
            </BasePasswordField.Toggle>
          </BasePasswordField.Group>
          {showStrength && (
            <div className="sui-passwordfield-strength">
              <div className="sui-passwordfield-segments" aria-hidden="true">
                {[1, 2, 3, 4].map((n) => (
                  <span key={n} className="sui-passwordfield-segment" data-checked={n <= level ? "" : undefined} />
                ))}
              </div>
              <span className="sui-passwordfield-word" aria-hidden="true">
                {words[level]}
              </span>
              <span className="sui-passwordfield-status" role="status">
                {spoken}
              </span>
            </div>
          )}
        </div>
      </BasePasswordField.Root>
      {description != null && <BaseField.Description className="sui-field-description">{description}</BaseField.Description>}
      {error != null && (
        <BaseField.Error className="sui-field-error" match={invalid ? true : undefined}>
          {error}
        </BaseField.Error>
      )}
    </BaseField.Root>
  );
}
