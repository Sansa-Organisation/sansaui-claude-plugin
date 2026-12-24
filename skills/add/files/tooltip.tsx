"use client";

import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import type { ReactElement, ReactNode } from "react";
import { useSansa } from "./provider";

export interface TooltipProps {
  content: ReactNode;
  children: ReactElement<Record<string, unknown>>;
  side?: "top" | "bottom" | "left" | "right" | "inline-start" | "inline-end";
}

/** A short label on hover and focus. The delay comes from the influence. */
export function Tooltip({ content, children, side = "top" }: TooltipProps) {
  const { container } = useSansa();
  return (
    <BaseTooltip.Root>
      <BaseTooltip.Trigger render={children} />
      <BaseTooltip.Portal container={container}>
        <BaseTooltip.Positioner className="sui-tooltip-positioner" side={side} sideOffset={8} collisionPadding={8}>
          <BaseTooltip.Popup className="sui-tooltip">{content}</BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}
