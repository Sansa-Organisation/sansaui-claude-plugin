"use client";

import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { type ComponentProps, type ReactElement, type ReactNode, useRef } from "react";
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
  const popup = useRef<HTMLDivElement>(null);
  // A long text with nothing to press in it would open at its end, on the first button. It opens at the top instead.
  const first = () => {
    const el = popup.current;
    if (!el || el.scrollHeight <= el.clientHeight + 1) return true;
    const stop = [...el.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex="0"]')].find((x) => x.tabIndex >= 0 && !x.matches(":disabled") && x.offsetParent);
    return stop && stop.getBoundingClientRect().bottom > el.getBoundingClientRect().bottom ? el : true;
  };
  return (
    <BaseDialog.Root {...props}>
      {trigger && <BaseDialog.Trigger render={trigger} />}
      <BaseDialog.Portal container={container}>
        <BaseDialog.Backdrop className="sui-dialog-backdrop" />
        <BaseDialog.Popup ref={popup} className="sui-dialog" initialFocus={first}>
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
