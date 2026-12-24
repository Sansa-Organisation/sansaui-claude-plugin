"use client";

import { Toolbar } from "@base-ui/react/toolbar";
import type { ReactNode } from "react";
import { cx } from "./lib";
import { Button } from "./button";
import { Tooltip } from "./tooltip";

export interface ToolbarTool {
  /** The tool's name: its accessible name and its tooltip. */
  label: string;
  icon: ReactNode;
  onClick?: () => void;
  /** Makes the tool a toggle with aria-pressed. */
  pressed?: boolean;
  disabled?: boolean;
}

export interface FloatingToolbarProps {
  /** Tools in order; "separator" draws a line between groups. */
  tools: (ToolbarTool | "separator")[];
  /** What the tools act on, e.g. "Drawing tools". */
  "aria-label": string;
  orientation?: "horizontal" | "vertical";
  /** Shows each tool's name in a tooltip on hover and focus. */
  tooltips?: boolean;
  className?: string;
}

/**
 * A raised bar of icon buttons over content, as the influence draws a floating toolbar or its popup surface.
 * Base UI Toolbar makes it one Tab stop with arrow keys between tools (the WAI-ARIA toolbar pattern); disabled
 * tools stay focusable so keyboard users can find them.
 */
export function FloatingToolbar({ tools, orientation = "horizontal", tooltips = true, className, ...props }: FloatingToolbarProps) {
  const side = orientation === "vertical" ? "inline-end" : "top";
  return (
    <Toolbar.Root className={cx("sui-toolbar", className)} orientation={orientation} data-orientation={orientation} {...props}>
      {tools.map((tool, i) => {
        if (tool === "separator") return <Toolbar.Separator key={`sep-${i}`} className="sui-toolbar-separator" />;
        const button = (
          <Toolbar.Button
            key={tool.label}
            disabled={tool.disabled}
            aria-label={tool.label}
            aria-pressed={tool.pressed}
            data-selected={tool.pressed ? "" : undefined}
            onClick={tool.onClick}
            render={<Button variant="ghost" size="sm" className="sui-toolbar-item" />}
          >
            {tool.icon}
          </Toolbar.Button>
        );
        return tooltips ? (
          <Tooltip key={tool.label} content={tool.label} side={side}>
            {button}
          </Tooltip>
        ) : (
          button
        );
      })}
    </Toolbar.Root>
  );
}
