"use client";

import { PreviewCard } from "@base-ui/react/preview-card";
import { behaviorDefaults } from "./behavior";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import { cx } from "./lib";
import { useSansa } from "./provider";

export interface HoverCardProps extends Omit<ComponentProps<typeof PreviewCard.Root>, "children"> {
  /** The link it previews. It stays the way to get there; the card only adds a look ahead. */
  trigger: ReactElement<Record<string, unknown>>;
  children: ReactNode;
  side?: "top" | "bottom" | "left" | "right" | "inline-start" | "inline-end";
  align?: "start" | "center" | "end";
  className?: string;
}

/** A preview of a link while the pointer rests on it, on the influence's popover surface and with its delays. */
export function HoverCard({ trigger, children, side = "bottom", align = "center", className, ...props }: HoverCardProps) {
  const { container, behavior } = useSansa();
  // Open and close delays from the influence's behavior (hoverCardDelay).
  const { open: delay, close: closeDelay } = behavior.hoverCardDelay ?? behaviorDefaults.hoverCardDelay;
  return (
    <PreviewCard.Root {...props}>
      <PreviewCard.Trigger render={trigger} delay={delay} closeDelay={closeDelay} />
      <PreviewCard.Portal container={container}>
        <PreviewCard.Positioner className="sui-hovercard-positioner" side={side} align={align} sideOffset={8} collisionPadding={8}>
          <PreviewCard.Popup className={cx("sui-hovercard", className)}>{children}</PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  );
}
