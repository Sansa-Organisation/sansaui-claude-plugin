"use client";

import { ScrollArea as BaseScrollArea } from "@base-ui/react/scroll-area";
import type { ComponentProps, CSSProperties, ReactNode, Ref } from "react";
import { cx } from "./lib";

export interface ScrollAreaProps extends Omit<ComponentProps<typeof BaseScrollArea.Root>, "className" | "children" | "style"> {
  children?: ReactNode;
  /** Names the scrolling region for screen readers. Give one when the area holds a meaningful region. */
  label?: string;
  /** Which scrollbars to draw. Default "vertical". */
  orientation?: "vertical" | "horizontal" | "both";
  /** Give the root its height or max-height here or in style. */
  className?: string;
  style?: CSSProperties;
  /** The scrolling element, for code that follows its scroll position (a table of contents, a scroll spy). */
  viewportRef?: Ref<HTMLDivElement>;
}

function Bar({ orientation }: { orientation: "vertical" | "horizontal" }) {
  return (
    <BaseScrollArea.Scrollbar
      orientation={orientation}
      className="sui-scrollarea-scrollbar"
      // Shown while the pointer is over the area or it scrolls; the influence decides how visible it is otherwise.
      render={(props, state) => <div {...props} data-open={state.hovering || state.scrolling ? "" : undefined} />}
    >
      <BaseScrollArea.Thumb className="sui-scrollarea-thumb" />
    </BaseScrollArea.Scrollbar>
  );
}

/**
 * A native scroll container with scrollbars drawn by the influence. Wheel, touch and keyboard scrolling stay native;
 * the viewport takes focus while it overflows so arrow and Page keys reach it.
 */
export function ScrollArea({ children, label, orientation = "vertical", className, style, viewportRef, ...props }: ScrollAreaProps) {
  return (
    <BaseScrollArea.Root className={cx("sui-scrollarea", className)} style={style} {...props}>
      <BaseScrollArea.Viewport ref={viewportRef} className="sui-scrollarea-viewport" role={label ? "region" : undefined} aria-label={label}>
        <BaseScrollArea.Content className="sui-scrollarea-content">{children}</BaseScrollArea.Content>
      </BaseScrollArea.Viewport>
      {orientation !== "horizontal" && <Bar orientation="vertical" />}
      {orientation !== "vertical" && <Bar orientation="horizontal" />}
      {orientation === "both" && <BaseScrollArea.Corner className="sui-scrollarea-corner" />}
    </BaseScrollArea.Root>
  );
}
