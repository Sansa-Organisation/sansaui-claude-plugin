"use client";

import { Popover as BasePopover } from "@base-ui/react/popover";
import { type ComponentProps, type ReactElement, type ReactNode, useEffect, useRef } from "react";
import { cx } from "./lib";
import { Button } from "./button";
import { focusAfterRemoval } from "./next-focus";
import { useSansa } from "./provider";

export interface ConfirmPopoverProps extends Omit<ComponentProps<typeof BasePopover.Root>, "children"> {
  /** The control that asks, usually a Button. */
  trigger: ReactElement<Record<string, unknown>>;
  /** The question, such as "Delete this key?". */
  title: ReactNode;
  /** What happens if they confirm. */
  description?: ReactNode;
  /** Names the action itself. Default "Delete". */
  confirmLabel?: string;
  /** Default "Cancel". */
  cancelLabel?: string;
  /** Runs on confirm. It may remove the trigger, at once or later: focus then moves to the nearest control left. */
  onConfirm: () => void;
  /** Runs on Cancel, Escape and an outside press. */
  onCancel?: () => void;
  /** Default "danger", for something that cannot be undone. */
  tone?: "danger" | "accent";
  side?: "top" | "bottom" | "left" | "right" | "inline-start" | "inline-end";
  align?: "start" | "center" | "end";
  className?: string;
}

const Warning = () => (
  <svg className="sui-confirmpopover-icon" viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="8" cy="8" r="7" fill="currentColor" />
    <path d="M8 4.5v4.25M8 11.2v.05" stroke="var(--sui-surface)" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

/**
 * A small confirmation next to the control that asked for it. Focus goes to Cancel, so a stray Enter never confirms;
 * Escape and an outside press cancel and return focus to the trigger. When confirming removes the trigger with its row,
 * focus moves to the next control nearby, or the one before.
 */
export function ConfirmPopover({
  trigger,
  title,
  description,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
  tone = "danger",
  side = "bottom",
  align = "center",
  className,
  onOpenChange,
  ...props
}: ConfirmPopoverProps) {
  const { container, behavior } = useSansa();
  // Material's rich tooltip uses text buttons; the rest a secondary Cancel and a primary confirm (behavior.confirmButtons).
  const text = behavior.confirmButtons === "text";
  const cancel = useRef<HTMLButtonElement>(null);
  const confirmed = useRef(false);
  const asker = useRef<HTMLButtonElement>(null);
  const settle = useRef<(() => void) | null>(null);
  // The popover usually lives in the row it deletes, so the place to move on to is found before confirming and used
  // when this unmounts. A tick later, so the popup's own focus return has had its turn.
  useEffect(
    () => () => {
      const move = settle.current;
      if (move) setTimeout(move, 0);
    },
    [],
  );
  return (
    <BasePopover.Root
      {...props}
      onOpenChange={(open, details) => {
        if (open) (confirmed.current = false), (settle.current = null);
        else if (!confirmed.current) onCancel?.();
        onOpenChange?.(open, details);
      }}
    >
      <BasePopover.Trigger ref={asker} render={trigger} />
      <BasePopover.Portal container={container}>
        <BasePopover.Positioner className="sui-confirmpopover-positioner" side={side} align={align} sideOffset={8} collisionPadding={8}>
          <BasePopover.Popup className={cx("sui-confirmpopover", className)} role="alertdialog" initialFocus={cancel}>
            <div className="sui-confirmpopover-head">
              <Warning />
              <div className="sui-confirmpopover-text">
                <BasePopover.Title className="sui-confirmpopover-title">{title}</BasePopover.Title>
                {description != null && <BasePopover.Description className="sui-confirmpopover-description">{description}</BasePopover.Description>}
              </div>
            </div>
            <div className="sui-confirmpopover-actions">
              <BasePopover.Close
                render={
                  <Button ref={cancel} variant={text ? "ghost" : "secondary"} size="sm">
                    {cancelLabel}
                  </Button>
                }
              />
              <BasePopover.Close
                render={
                  <Button
                    variant={tone === "danger" ? "danger" : text ? "ghost" : "primary"}
                    size="sm"
                    onClick={() => {
                      confirmed.current = true;
                      if (asker.current) settle.current = focusAfterRemoval(asker.current);
                      onConfirm();
                    }}
                  >
                    {confirmLabel}
                  </Button>
                }
              />
            </div>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}
