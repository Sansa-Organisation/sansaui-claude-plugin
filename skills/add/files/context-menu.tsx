"use client";

import { ContextMenu as BaseContextMenu } from "@base-ui/react/context-menu";
import type { ComponentProps, KeyboardEvent, ReactElement, ReactNode } from "react";
import { useSansa } from "./provider";

export interface ContextMenuProps extends ComponentProps<typeof BaseContextMenu.Root> {
  /**
   * The area that opens the menu on right click or long press. Make it focusable (tabIndex={0}) and give it a name,
   * so keyboard users can open the menu with Shift+F10 or the Menu key.
   */
  trigger: ReactElement<Record<string, unknown>>;
  /** MenuItem, MenuGroup and MenuSeparator, as in Menu. */
  children: ReactNode;
}

/**
 * Shift+F10 and the Menu key open the menu at the focused area's corner. Browsers do not reliably turn these keys into
 * a contextmenu event at the focused element, so the key is handled here and the native one cancelled.
 */
function openFromKeyboard(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
  event.preventDefault();
  const r = event.currentTarget.getBoundingClientRect();
  event.currentTarget.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: r.left + 8, clientY: r.top + 8 }));
}

/**
 * Actions for what is under the pointer, opened by right click, long press, Shift+F10 or the Menu key. It is the
 * influence's menu: same surface, rows, highlight and motion.
 */
export function ContextMenu({ trigger, children, ...props }: ContextMenuProps) {
  const { container } = useSansa();
  return (
    <BaseContextMenu.Root {...props}>
      <BaseContextMenu.Trigger render={trigger} onKeyDown={openFromKeyboard} />
      <BaseContextMenu.Portal container={container}>
        <BaseContextMenu.Positioner className="sui-menu-positioner" collisionPadding={8}>
          <BaseContextMenu.Popup className="sui-menu">{children}</BaseContextMenu.Popup>
        </BaseContextMenu.Positioner>
      </BaseContextMenu.Portal>
    </BaseContextMenu.Root>
  );
}
