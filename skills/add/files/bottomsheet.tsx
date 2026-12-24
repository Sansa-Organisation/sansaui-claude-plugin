"use client";

import { Drawer as BaseDrawer } from "@base-ui/react/drawer";
import { type ComponentProps, type KeyboardEvent, type ReactElement, type ReactNode, useMemo, useRef, useState } from "react";
import { cx } from "./lib";
import { CloseIcon } from "./icon-set";
import { useSansa } from "./provider";

export type BottomSheetDetent = "peek" | "half" | "full";

const ORDER: BottomSheetDetent[] = ["peek", "half", "full"];
const NAMES: Record<BottomSheetDetent, string> = { peek: "Peek", half: "Half height", full: "Full height" };

export interface BottomSheetProps
  extends Omit<ComponentProps<typeof BaseDrawer.Root>, "children" | "snapPoints" | "snapPoint" | "defaultSnapPoint" | "onSnapPointChange" | "swipeDirection" | "modal"> {
  /** The element that opens the sheet. Leave out for a controlled sheet. */
  trigger?: ReactElement<Record<string, unknown>>;
  title: ReactNode;
  description?: ReactNode;
  /** The heights the sheet rests at, lowest first. */
  detents?: BottomSheetDetent[];
  /** The detent it opens at, uncontrolled. */
  defaultDetent?: BottomSheetDetent;
  /** The current detent, controlled. */
  detent?: BottomSheetDetent;
  onDetentChange?: (detent: BottomSheetDetent) => void;
  /** Pixels shown at the peek detent. */
  peekHeight?: number;
  /** Names the close button for screen readers. */
  closeLabel?: string;
  /** Names the handle for screen readers. */
  handleLabel?: string;
  className?: string;
  children?: ReactNode;
}

/**
 * A sheet that rises from the bottom and rests at a peek, half the screen or full height. Drag it, or use the handle
 * from the keyboard: it is a slider whose steps are the detents.
 */
export function BottomSheet({
  trigger,
  title,
  description,
  detents = ORDER,
  defaultDetent = "half",
  detent,
  onDetentChange,
  peekHeight = 160,
  closeLabel = "Close",
  handleLabel = "Sheet height",
  className,
  children,
  ...props
}: BottomSheetProps) {
  const { container } = useSansa();
  const handle = useRef<HTMLDivElement>(null);
  const steps = useMemo(() => ORDER.filter((d) => detents.includes(d)), [detents]);
  // Base UI snap points: a pixel string for the peek, fractions of the viewport for the rest (1 is clamped to the sheet).
  const points = useMemo(() => steps.map((d) => (d === "peek" ? `${peekHeight}px` : d === "half" ? 0.5 : 1)), [steps, peekHeight]);
  const [inner, setInner] = useState<BottomSheetDetent>(steps.includes(defaultDetent) ? defaultDetent : steps[0]!);
  const current = detent ?? inner;
  const index = Math.max(0, steps.indexOf(current));
  const go = (next: BottomSheetDetent) => {
    if (detent === undefined) setInner(next);
    onDetentChange?.(next);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const last = steps.length - 1;
    const to: Record<string, number> = {
      ArrowUp: Math.min(last, index + 1),
      ArrowRight: Math.min(last, index + 1),
      PageUp: Math.min(last, index + 1),
      ArrowDown: Math.max(0, index - 1),
      ArrowLeft: Math.max(0, index - 1),
      PageDown: Math.max(0, index - 1),
      Home: 0,
      End: last,
      // Apple's grabber steps up and wraps around when activated.
      Enter: index === last ? 0 : index + 1,
      " ": index === last ? 0 : index + 1,
    };
    const next = to[e.key];
    if (next === undefined) return;
    e.preventDefault();
    if (next !== index) go(steps[next]!);
  };

  return (
    <BaseDrawer.Root
      swipeDirection="down"
      snapPoints={points}
      snapPoint={points[index]}
      onSnapPointChange={(point) => {
        const i = points.indexOf(point as never);
        if (i >= 0) go(steps[i]!);
      }}
      {...props}
    >
      {trigger && <BaseDrawer.Trigger render={trigger} />}
      <BaseDrawer.Portal container={container}>
        <BaseDrawer.Backdrop className="sui-bottomsheet-backdrop" />
        <BaseDrawer.Viewport className="sui-bottomsheet-viewport">
          <BaseDrawer.Popup
            className={cx("sui-bottomsheet", className)}
            data-detent={current}
            // From the keyboard, focus starts on the handle, which says how tall the sheet is and can change it.
            initialFocus={(type) => (type === "keyboard" ? handle.current : true)}
            // While a finger drags it, the sheet follows without easing.
            style={(state) => (state.swiping ? { transition: "none" } : undefined)}
          >
            <div
              ref={handle}
              className="sui-bottomsheet-handle"
              role="slider"
              tabIndex={0}
              aria-label={handleLabel}
              aria-orientation="vertical"
              aria-valuemin={1}
              aria-valuemax={steps.length}
              aria-valuenow={index + 1}
              aria-valuetext={NAMES[current]}
              onKeyDown={onKeyDown}
            >
              <span className="sui-bottomsheet-grabber" />
            </div>
            <div className="sui-bottomsheet-header">
              <div className="sui-bottomsheet-heading">
                <BaseDrawer.Title className="sui-bottomsheet-title">{title}</BaseDrawer.Title>
                {description != null && <BaseDrawer.Description className="sui-bottomsheet-description">{description}</BaseDrawer.Description>}
              </div>
              <BaseDrawer.Close className="sui-bottomsheet-close" aria-label={closeLabel}>
                <CloseIcon />
              </BaseDrawer.Close>
            </div>
            <BaseDrawer.Content className="sui-bottomsheet-body">{children}</BaseDrawer.Content>
          </BaseDrawer.Popup>
        </BaseDrawer.Viewport>
      </BaseDrawer.Portal>
    </BaseDrawer.Root>
  );
}

/** Closes the bottom sheet it is in: <BottomSheetClose render={<Button>Done</Button>} /> */
export const BottomSheetClose = BaseDrawer.Close;
