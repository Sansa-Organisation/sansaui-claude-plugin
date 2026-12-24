"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import { Badge } from "./badge";
import { cx } from "./lib";
import { ToggleGroup } from "./segmented";

export type BillingPeriod = "monthly" | "yearly";

export interface BillingToggleProps {
  value?: BillingPeriod;
  defaultValue?: BillingPeriod;
  onValueChange?: (value: BillingPeriod) => void;
  /** The yearly saving in percent, shown as a badge on the yearly item. 0 or leaving it out hides the badge. */
  savings?: number;
  labels?: { monthly?: ReactNode; yearly?: ReactNode; save?: (percent: number) => ReactNode };
  /** Names the group for screen readers. Default "Billing period". */
  "aria-label"?: string;
  disabled?: boolean;
  className?: string;
}

/** Monthly or yearly billing: the influence's segmented control, with the yearly saving as a badge. */
export function BillingToggle({ value, defaultValue = "monthly", onValueChange, savings = 0, labels, "aria-label": label = "Billing period", disabled, className }: BillingToggleProps) {
  const [inner, setInner] = useState<BillingPeriod>(defaultValue);
  const current = value ?? inner;
  const save = savings > 0 ? (labels?.save?.(savings) ?? `Save ${savings}%`) : null;
  return (
    <ToggleGroup
      className={cx("sui-billingtoggle", className)}
      aria-label={label}
      disabled={disabled}
      value={[current]}
      onValueChange={(next) => {
        const v = next[0] as BillingPeriod | undefined;
        if (!v) return;
        if (value === undefined) setInner(v);
        onValueChange?.(v);
      }}
      items={[
        { value: "monthly", label: <span className="sui-billingtoggle-label">{labels?.monthly ?? "Monthly"}</span> },
        {
          value: "yearly",
          label: (
            <span className="sui-billingtoggle-label">
              {labels?.yearly ?? "Yearly"}
              {save && (
                <Badge tone="success" className="sui-billingtoggle-save">
                  {/* Read as "Yearly, save 20%". */}
                  <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap" }}>, </span>
                  {save}
                </Badge>
              )}
            </span>
          ),
        },
      ]}
    />
  );
}
