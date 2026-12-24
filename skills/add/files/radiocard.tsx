"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup as BaseRadioGroup } from "@base-ui/react/radio-group";
import { type ComponentProps, type CSSProperties, type ReactNode, useId } from "react";
import { cx } from "./lib";
import { CheckIcon } from "./icon-set";

export interface RadioCardItem {
  value: string;
  title: ReactNode;
  description?: ReactNode;
  /** Printed at the end of the title row, such as "$12 / month". */
  price?: ReactNode;
  disabled?: boolean;
}

export interface RadioCardsProps extends Omit<ComponentProps<typeof BaseRadioGroup>, "className" | "children" | "value" | "defaultValue" | "onValueChange"> {
  items: RadioCardItem[];
  /** The chosen card; null while none is. Leave out to let the group keep it. */
  value?: string | null;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** A fixed number of columns. Leave out to fit as many cards as the influence's minimum width allows. */
  columns?: number;
  className?: string;
}

/**
 * One choice from a few options that need a sentence or a price each. Each card is a radio: one Tab stop for the
 * group, arrow keys move and choose. The chosen card shows the influence's ring and check.
 */
export function RadioCards({ items, columns, className, style, onValueChange, ...props }: RadioCardsProps) {
  const id = useId();
  const cols = columns ? ({ "--_cols": `repeat(${columns}, minmax(0, 1fr))` } as CSSProperties) : undefined;
  return (
    <BaseRadioGroup
      className={cx("sui-radiocard", className)}
      style={{ ...cols, ...(style as CSSProperties) }}
      onValueChange={onValueChange ? (v) => onValueChange(v as string) : undefined}
      {...props}
    >
      {items.map((item, i) => {
        const t = `${id}-t${i}`;
        const d = item.description ? `${id}-d${i}` : undefined;
        const p = item.price ? `${id}-p${i}` : undefined;
        return (
          <Radio.Root
            key={item.value}
            value={item.value}
            disabled={item.disabled}
            className="sui-radiocard-card"
            render={<div />}
            aria-labelledby={t}
            aria-describedby={[p, d].filter(Boolean).join(" ") || undefined}
          >
            <span className="sui-radiocard-head">
              <span id={t} className="sui-radiocard-title">
                {item.title}
              </span>
              {item.price && (
                <span id={p} className="sui-radiocard-price">
                  <bdi>{item.price}</bdi>
                </span>
              )}
            </span>
            {item.description && (
              <span id={d} className="sui-radiocard-description">
                {item.description}
              </span>
            )}
            <Radio.Indicator keepMounted className="sui-radiocard-check" aria-hidden="true">
              <CheckIcon />
            </Radio.Indicator>
          </Radio.Root>
        );
      })}
    </BaseRadioGroup>
  );
}
