"use client";

import { type ComponentProps, type ReactNode, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { cx } from "./lib";
import { CheckIcon } from "./icon-set";
import { PHONE_QUERY, useMediaQuery } from "./media-query";

export interface Step {
  title: ReactNode;
  description?: ReactNode;
  /** Marks the step as failed; a string replaces the description with the error. */
  error?: boolean | string;
}

type Status = "complete" | "current" | "upcoming" | "error";

export interface StepperProps extends Omit<ComponentProps<"ol">, "children"> {
  steps: Step[];
  /** Index of the current step. Steps before it are complete; pass steps.length when all are done. */
  current: number;
  orientation?: "horizontal" | "vertical";
  /** A horizontal stepper turns vertical on phones, and wherever its steps don't fit side by side. */
  responsive?: boolean;
  /** Makes finished and current steps buttons that go back to them. */
  onStepSelect?: (index: number) => void;
  /** Words read out for each state. */
  statusLabels?: Partial<Record<Status, string>>;
}

const LABELS: Record<Status, string> = { complete: "Completed", current: "Current", upcoming: "Not started", error: "Error" };

// The state goes on every part that styles by it: data-checked is done, data-active current, data-invalid an error.
const attrs = (s: Status) => ({
  "data-checked": s === "complete" ? "" : undefined,
  "data-active": s === "current" ? "" : undefined,
  "data-invalid": s === "error" ? "" : undefined,
});

const Check = () => <CheckIcon className="sui-stepper-glyph" style={{ strokeWidth: "1.8px" }} />;
const Warning = () => (
  <svg className="sui-stepper-glyph" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M8 3.5v5.5M8 12.5v.01" />
  </svg>
);

/** True while a horizontal stepper is wider than its container, whatever the window's width. */
function useTooNarrow(on: boolean, content: string) {
  const ref = useRef<HTMLOListElement>(null);
  const [width, setWidth] = useState(0);
  // The width the steps need side by side, known once they have failed to fit.
  const [needed, setNeeded] = useState({ content, width: 0 });
  const tooNarrow = on && needed.content === content && width < needed.width;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!on || !el) return;
    const watch = new ResizeObserver(() => setWidth(el.clientWidth));
    watch.observe(el);
    return () => watch.disconnect();
  }, [on]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!on || !el || tooNarrow || el.scrollWidth <= el.clientWidth + 1) return;
    setWidth(el.clientWidth);
    setNeeded({ content, width: el.scrollWidth });
  }, [on, tooNarrow, width, content]);
  return [ref, tooNarrow] as const;
}

/**
 * The steps of a task. Each step's state shows on its marker (a number, a check or a warning) and is written out for
 * screen readers, and the current step carries aria-current="step".
 */
export function Stepper({
  steps,
  current,
  orientation = "horizontal",
  responsive = true,
  onStepSelect,
  statusLabels,
  className,
  ref,
  "aria-label": label = "Progress",
  ...props
}: StepperProps) {
  const phone = useMediaQuery(PHONE_QUERY);
  // Titles can be any node, so their text stands in for them; the current title can be bolder, and so wider.
  const content = `${current}|${steps.map((s) => `${typeof s.title === "string" ? s.title : ""}/${typeof s.error === "string" ? s.error : typeof s.description === "string" ? s.description : ""}`).join("|")}`;
  const [list, tooNarrow] = useTooNarrow(responsive && !phone && orientation === "horizontal", content);
  useImperativeHandle(ref, () => list.current!, [list]);
  const placement = responsive && (phone || tooNarrow) ? "vertical" : orientation;
  const words = { ...LABELS, ...statusLabels };

  return (
    <ol ref={list} aria-label={label} data-orientation={placement} className={cx("sui-stepper", className)} {...props}>
      {steps.map((step, i) => {
        const status: Status = step.error ? "error" : i < current ? "complete" : i === current ? "current" : "upcoming";
        const a = attrs(status);
        const description = typeof step.error === "string" ? step.error : step.description;
        const clickable = onStepSelect && status !== "upcoming" && i <= current;
        const inner = (
          <>
            <span className="sui-stepper-indicator" aria-hidden="true" {...a}>
              {status === "complete" ? <Check /> : status === "error" ? <Warning /> : <span className="sui-stepper-number">{i + 1}</span>}
            </span>
            <span className="sui-stepper-text">
              <span className="sui-stepper-title" {...a}>
                {step.title}
                <span className="sui-stepper-status">, {words[status]}</span>
              </span>
              {description != null && (
                <span className="sui-stepper-description" {...a}>
                  {description}
                </span>
              )}
            </span>
          </>
        );
        return (
          <li key={i} className="sui-stepper-step" aria-current={status === "current" || (i === current && status === "error") ? "step" : undefined} {...a}>
            {clickable ? (
              <button type="button" className="sui-stepper-head" style={{ cursor: "pointer" }} onClick={() => onStepSelect(i)}>
                {inner}
              </button>
            ) : (
              <span className="sui-stepper-head">{inner}</span>
            )}
            {i < steps.length - 1 && <span className="sui-stepper-connector" aria-hidden="true" {...a} />}
          </li>
        );
      })}
    </ol>
  );
}
