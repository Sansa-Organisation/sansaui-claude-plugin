"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup as BaseRadioGroup } from "@base-ui/react/radio-group";
import { type ComponentProps, type ReactNode, useId } from "react";
import { cx } from "./lib";

export interface RadioGroupProps extends Omit<ComponentProps<typeof BaseRadioGroup>, "className" | "children"> {
  items: { value: string; label: ReactNode; disabled?: boolean }[];
  orientation?: "vertical" | "horizontal";
  /** The visible name of the group, above it, as on a text field. Without one, name the group with aria-label or aria-labelledby. */
  label?: ReactNode;
  className?: string;
}

/** One choice from a short list. The mark follows the influence: a ring and dot, a filled circle, or a thick ring. */
export function RadioGroup({ items, orientation = "vertical", label, className, ...props }: RadioGroupProps) {
  const id = useId();
  const group = (
    <BaseRadioGroup
      aria-labelledby={label != null ? id : undefined}
      className={cx("sui-radio-group", className)}
      style={orientation === "horizontal" ? { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 20 } : undefined}
      {...props}
    >
      {items.map((item) => (
        <label key={item.value} className="sui-radio-label">
          <Radio.Root value={item.value} disabled={item.disabled} className="sui-radio">
            <Radio.Indicator keepMounted className="sui-radio-indicator" />
          </Radio.Root>
          {item.label}
        </label>
      ))}
    </BaseRadioGroup>
  );
  if (label == null) return group;
  return (
    <div className="sui-field">
      <span id={id} className="sui-field-label">
        {label}
      </span>
      {group}
    </div>
  );
}
