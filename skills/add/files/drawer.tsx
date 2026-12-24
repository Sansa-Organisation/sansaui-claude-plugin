"use client";

import { Drawer as BaseDrawer } from "@base-ui/react/drawer";
import { type ComponentProps, type ReactElement, type ReactNode } from "react";
import { cx } from "./lib";
import { CloseIcon } from "./icon-set";
import { PHONE_QUERY, useMediaQuery } from "./media-query";
import { useSansa } from "./provider";

// Components copied before these moved to their own file still ask for them here.
export { PHONE_QUERY, useMediaQuery };

export interface DrawerProps extends Omit<ComponentProps<typeof BaseDrawer.Root>, "swipeDirection" | "children"> {
  /** The element that opens the drawer. Leave out for a controlled drawer. */
  trigger?: ReactElement<Record<string, unknown>>;
  title: ReactNode;
  description?: ReactNode;
  /** Buttons along the bottom. Wrap one in DrawerClose to close on click. */
  footer?: ReactNode;
  /** The edge it slides in from. On a phone-width screen it rises from the bottom instead. */
  side?: "start" | "end";
  /** Names the close button for screen readers. */
  closeLabel?: string;
  className?: string;
  children?: ReactNode;
}

/**
 * A panel that slides in from the side of the page. On a phone it becomes a bottom sheet that can be swiped down.
 * Its width, corners, rules and motion come from the influence.
 */
export function Drawer({ trigger, title, description, footer, side = "end", closeLabel = "Close", className, children, ...props }: DrawerProps) {
  const { container, dir } = useSansa();
  const phone = useMediaQuery(PHONE_QUERY);
  const placement = phone ? "bottom" : side;
  const rtl = dir === "rtl";
  const swipeDirection = placement === "bottom" ? "down" : (placement === "start") !== rtl ? "left" : "right";
  return (
    <BaseDrawer.Root swipeDirection={swipeDirection} {...props}>
      {trigger && <BaseDrawer.Trigger render={trigger} />}
      <BaseDrawer.Portal container={container}>
        <BaseDrawer.Backdrop className="sui-drawer-backdrop" />
        {/* An unstyled container; Base UI runs swipe-to-dismiss and touch scroll locking from it. */}
        <BaseDrawer.Viewport>
          <BaseDrawer.Popup
            className={cx("sui-drawer", className)}
            data-side={placement}
            // While a finger drags it, the drawer follows without easing.
            style={(state) => (state.swiping ? { transition: "none" } : undefined)}
          >
            <div className="sui-drawer-handle" aria-hidden="true" />
            <div className="sui-drawer-header">
              <div className="sui-drawer-heading">
                <BaseDrawer.Title className="sui-drawer-title">{title}</BaseDrawer.Title>
                {description != null && <BaseDrawer.Description className="sui-drawer-description">{description}</BaseDrawer.Description>}
              </div>
              <BaseDrawer.Close className="sui-drawer-close" aria-label={closeLabel}>
                <CloseIcon />
              </BaseDrawer.Close>
            </div>
            {children != null && <BaseDrawer.Content className="sui-drawer-body">{children}</BaseDrawer.Content>}
            {footer != null && <div className="sui-drawer-footer">{footer}</div>}
          </BaseDrawer.Popup>
        </BaseDrawer.Viewport>
      </BaseDrawer.Portal>
    </BaseDrawer.Root>
  );
}

/** Closes the drawer it is in: <DrawerClose render={<Button variant="secondary">Cancel</Button>} /> */
export const DrawerClose = BaseDrawer.Close;
