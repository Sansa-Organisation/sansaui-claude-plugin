"use client";

import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import type { ComponentProps, ReactElement, ReactNode } from "react";
import { useSansa } from "./provider";

export interface DialogProps extends ComponentProps<typeof BaseDialog.Root> {
  /** The element that opens the dialog. Leave out for a controlled dialog. */
  trigger?: ReactElement<Record<string, unknown>>;
  title: ReactNode;
  description?: ReactNode;
  /** Buttons, the main action last. Wrap one in DialogClose to close on click. */
  actions?: ReactNode;
  children?: ReactNode;
}

/** A modal decision. How it arrives (zoom, slide or fade) comes from the influence. */
export function Dialog({ trigger, title, description, actions, children, ...props }: DialogProps) {
  const { container } = useSansa();
  return (
    <BaseDialog.Root {...props}>
      {trigger && <BaseDialog.Trigger render={trigger} />}
      <BaseDialog.Portal container={container}>
        <BaseDialog.Backdrop className="sui-dialog-backdrop" />
        <BaseDialog.Popup className="sui-dialog">
          <BaseDialog.Title className="sui-dialog-title">{title}</BaseDialog.Title>
          {description != null && <BaseDialog.Description className="sui-dialog-description">{description}</BaseDialog.Description>}
          {children != null && <div className="sui-dialog-body">{children}</div>}
          {actions != null && <div className="sui-dialog-actions">{actions}</div>}
        </BaseDialog.Popup>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  );
}

/** Closes the dialog it is in: <DialogClose render={<Button variant="secondary">Cancel</Button>} /> */
export const DialogClose = BaseDialog.Close;
