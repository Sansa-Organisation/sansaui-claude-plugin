"use client";

import { Switch as BaseSwitch } from "@base-ui/react/switch";
import type { ComponentProps } from "react";
import { cx } from "./lib";

export type SwitchProps = Omit<ComponentProps<typeof BaseSwitch.Root>, "className"> & { className?: string };

/** Turns a setting on or off at once. */
export function Switch({ className, ...props }: SwitchProps) {
  return (
    <BaseSwitch.Root className={cx("sui-switch", className)} {...props}>
      <BaseSwitch.Thumb className="sui-switch-thumb" />
    </BaseSwitch.Root>
  );
}
