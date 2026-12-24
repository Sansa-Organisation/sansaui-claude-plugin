"use client";

import { Children, type ComponentProps, cloneElement, isValidElement, type ReactElement } from "react";
import { cx } from "./lib";

export interface ButtonGroupProps extends ComponentProps<"div"> {
  orientation?: "horizontal" | "vertical";
  /** What the buttons do together, e.g. "Zoom". */
  "aria-label"?: string;
}

/**
 * Joins Buttons into one control with shared outlines and only the outer corners rounded, as the influence draws
 * it: edge to edge (Primer, Ant Design, shadcn, Carbon), or a hair apart with smaller inner corners (Material).
 * Each button stays its own Tab stop.
 */
export function ButtonGroup({ orientation = "horizontal", className, children, ...props }: ButtonGroupProps) {
  return (
    <div role="group" className={cx("sui-buttongroup", className)} data-orientation={orientation} {...props}>
      {Children.map(children, (child) => {
        if (!isValidElement<{ className?: string }>(child)) return child;
        return cloneElement(child as ReactElement<{ className?: string }>, { className: cx(child.props.className, "sui-buttongroup-item") });
      })}
    </div>
  );
}
