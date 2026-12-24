"use client";

import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "./lib";

type RootProps = ComponentProps<typeof BaseTabs.Root>;

export interface TabsProps extends Omit<RootProps, "className"> {
  /** The tabs. Panels go in children, one TabsPanel per value. */
  items: { value: string; label: ReactNode; disabled?: boolean }[];
  className?: string;
  "aria-label"?: string;
}

/** Tabs: an underline or a segmented control, whichever the influence uses. */
export function Tabs({ items, className, children, "aria-label": label, ...props }: TabsProps) {
  return (
    <BaseTabs.Root className={cx("sui-tabs", className)} {...props}>
      <BaseTabs.List className="sui-tabs-list" aria-label={label}>
        {items.map((t) => (
          <BaseTabs.Tab key={t.value} value={t.value} disabled={t.disabled} className="sui-tabs-tab">
            {t.label}
          </BaseTabs.Tab>
        ))}
        <BaseTabs.Indicator className="sui-tabs-indicator" />
      </BaseTabs.List>
      {children}
    </BaseTabs.Root>
  );
}

export function TabsPanel({ className, ...props }: Omit<ComponentProps<typeof BaseTabs.Panel>, "className"> & { className?: string }) {
  return <BaseTabs.Panel className={cx("sui-tabs-panel", className)} {...props} />;
}
