"use client";

import type { ComponentProps, ReactNode } from "react";
import { cx } from "./lib";
import { Button } from "./button";
import { ChevronDownIcon } from "./icon-set";
import { Menu } from "./menu";

export interface SplitButtonProps extends Omit<ComponentProps<typeof Button>, "children"> {
  /** The main action's label. */
  children: ReactNode;
  /** MenuItem elements: the related actions. */
  menu: ReactNode;
  /** The menu trigger's accessible name. */
  menuLabel?: string;
  /** Which side of the menu lines up with the button group. */
  align?: "start" | "end";
}

/**
 * A main action and a menu of related ones, joined like a ButtonGroup. The main button runs onClick; the chevron
 * opens a Menu with the usual arrow keys and Escape. The influence decides the join and whether the chevron turns.
 */
export function SplitButton({ children, menu, menuLabel = "More options", align = "end", variant = "primary", size = "md", disabled, className, ...props }: SplitButtonProps) {
  return (
    <div role="group" className={cx("sui-buttongroup", "sui-splitbutton", className)} data-orientation="horizontal">
      <Button variant={variant} size={size} disabled={disabled} className="sui-buttongroup-item" {...props}>
        {children}
      </Button>
      <Menu
        align={align}
        trigger={
          <Button variant={variant} size={size} disabled={disabled} aria-label={menuLabel} className="sui-buttongroup-item sui-splitbutton-trigger">
            <span className="sui-splitbutton-chevron">
              <ChevronDownIcon />
            </span>
          </Button>
        }
      >
        {menu}
      </Menu>
    </div>
  );
}
