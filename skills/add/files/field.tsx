"use client";

import { Field as BaseField } from "@base-ui/react/field";
import { Input as BaseInput } from "@base-ui/react/input";
import { type ComponentProps, forwardRef, type ReactNode } from "react";
import { cx } from "./lib";

export interface InputProps extends Omit<ComponentProps<typeof BaseInput>, "size" | "className"> {
  size?: "sm" | "md" | "lg";
  className?: string;
}

/** A single-line text box. Inside a Field it is labelled and validated by the field. */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ size = "md", className, ...props }, ref) {
  return <BaseInput ref={ref} className={cx("sui-input", className)} data-size={size} {...props} />;
});

export interface FieldProps extends Omit<ComponentProps<typeof BaseField.Root>, "className"> {
  label?: ReactNode;
  description?: ReactNode;
  /** Shown when the control is invalid. */
  error?: ReactNode;
  className?: string;
}

/** A label, a control, help text and an error, wired together. */
export function Field({ label, description, error, className, children, ...props }: FieldProps) {
  return (
    <BaseField.Root className={cx("sui-field", className)} {...props}>
      {label != null && <BaseField.Label className="sui-field-label">{label}</BaseField.Label>}
      {children}
      {description != null && <BaseField.Description className="sui-field-description">{description}</BaseField.Description>}
      {error != null && <BaseField.Error className="sui-field-error" match={props.invalid ? true : undefined}>{error}</BaseField.Error>}
    </BaseField.Root>
  );
}

export interface TextFieldProps extends Omit<InputProps, "ref"> {
  label?: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  invalid?: boolean;
}

/** Field and Input in one. */
export function TextField({ label, description, error, invalid, disabled, className, ...input }: TextFieldProps) {
  return (
    <Field label={label} description={description} error={error} invalid={invalid} disabled={disabled} className={className}>
      <Input {...input} />
    </Field>
  );
}
