"use client";

import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "./lib";

export interface CheckboxProps extends Omit<ComponentProps<typeof BaseCheckbox.Root>, "className" | "children"> {
  children?: ReactNode;
  className?: string;
}

/** A checkbox, with its label when given children. The mark draws itself in with the influence's motion. */
export function Checkbox({ children, className, indeterminate, ...props }: CheckboxProps) {
  const box = (
    <BaseCheckbox.Root className={cx("sui-checkbox", children == null && className)} indeterminate={indeterminate} {...props}>
      <BaseCheckbox.Indicator keepMounted render={<svg viewBox="0 0 16 16" aria-hidden="true" />} className="sui-checkbox-indicator">
        {indeterminate ? <path d="M4 8h8" pathLength={24} /> : <path d="M3.5 8.5l3 3 6-7" pathLength={24} />}
      </BaseCheckbox.Indicator>
    </BaseCheckbox.Root>
  );
  if (children == null) return box;
  return (
    <label className={cx("sui-checkbox-label", className)}>
      {box}
      {children}
    </label>
  );
}
