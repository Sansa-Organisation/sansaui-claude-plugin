"use client";

import { Menu as BaseMenu } from "@base-ui/react/menu";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import { cx } from "./lib";
import { useSansa } from "./provider";

export interface MenuProps extends ComponentProps<typeof BaseMenu.Root> {
  /** The element that opens the menu, usually a Button. */
  trigger: ReactElement<Record<string, unknown>>;
  side?: "top" | "bottom" | "left" | "right" | "inline-start" | "inline-end";
  align?: "start" | "center" | "end";
  children: ReactNode;
}

/** A list of actions that opens from a trigger. */
export function Menu({ trigger, side = "bottom", align = "start", children, ...props }: MenuProps) {
  const { container } = useSansa();
  return (
    <BaseMenu.Root {...props}>
      <BaseMenu.Trigger render={trigger} />
      <BaseMenu.Portal container={container}>
        <BaseMenu.Positioner className="sui-menu-positioner" side={side} align={align} sideOffset={6} collisionPadding={8}>
          <BaseMenu.Popup className="sui-menu">{children}</BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}

export interface MenuItemProps extends Omit<ComponentProps<typeof BaseMenu.Item>, "className"> {
  icon?: ReactNode;
  /** A keyboard shortcut to show, e.g. "⌘D". */
  shortcut?: string;
  className?: string;
}

export function MenuItem({ icon, shortcut, children, className, ...props }: MenuItemProps) {
  return (
    <BaseMenu.Item className={cx("sui-menu-item", className)} {...props}>
      {icon}
      <span className="sui-menu-text">{children}</span>
      {shortcut && <kbd className="sui-menu-shortcut">{shortcut}</kbd>}
    </BaseMenu.Item>
  );
}

export const MenuSeparator = () => <BaseMenu.Separator className="sui-menu-separator" />;

export function MenuGroup({ label, children }: { label?: ReactNode; children: ReactNode }) {
  return (
    <BaseMenu.Group>
      {label != null && <BaseMenu.GroupLabel className="sui-menu-label">{label}</BaseMenu.GroupLabel>}
      {children}
    </BaseMenu.Group>
  );
}
