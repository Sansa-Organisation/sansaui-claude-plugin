"use client";

import { Popover as BasePopover } from "@base-ui/react/popover";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import { useSansa } from "./provider";

export interface PopoverProps extends ComponentProps<typeof BasePopover.Root> {
  /** The element that opens it, usually a Button. */
  trigger: ReactElement<Record<string, unknown>>;
  title?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  side?: "top" | "bottom" | "left" | "right" | "inline-start" | "inline-end";
  align?: "start" | "center" | "end";
  /** Width in px, for content that needs more than the influence's own. It narrows on a small screen. */
  width?: number;
}

/** Rich content next to its trigger, on the same surface as the influence's menus. */
export function Popover({ trigger, title, description, children, side = "bottom", align = "center", width, ...props }: PopoverProps) {
  const { container } = useSansa();
  return (
    <BasePopover.Root {...props}>
      <BasePopover.Trigger render={trigger} />
      <BasePopover.Portal container={container}>
        <BasePopover.Positioner className="sui-popover-positioner" side={side} align={align} sideOffset={8} collisionPadding={8}>
          <BasePopover.Popup className="sui-popover" style={width ? { width: `min(${width}px, var(--available-width, 100vw))` } : undefined}>
            {title != null && <BasePopover.Title className="sui-popover-title">{title}</BasePopover.Title>}
            {description != null && <BasePopover.Description className="sui-popover-description">{description}</BasePopover.Description>}
            {children}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}

/** Closes the popover it is in: <PopoverClose render={<Button>Done</Button>} /> */
export const PopoverClose = BasePopover.Close;
