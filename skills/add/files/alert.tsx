"use client";

import { type HTMLAttributes, type ReactNode, useRef, useState } from "react";
import { cx } from "./lib";
import { CloseIcon, signs } from "./icon-set";

type Tone = "info" | "success" | "warning" | "danger";

/** Each tone has its own shape as well as its own color: a circle, a circle with a check, a triangle, an octagon. */
export function AlertIcon({ tone }: { tone: Tone }) {
  const { soft, crisp, mark, dot } = signs[tone] as { soft: string; crisp: string; mark: string; dot?: string };
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <g className="sui-alert-shape">
        <path d={soft} vectorEffect="non-scaling-stroke" style={{ display: "var(--sui-base-icon-soft, inline)" }} />
        <path d={crisp} vectorEffect="non-scaling-stroke" style={{ display: "var(--sui-base-icon-crisp, none)" }} />
      </g>
      <path className="sui-alert-glyph" d={mark} vectorEffect="non-scaling-stroke" />
      {dot && <path className="sui-alert-glyph" d={dot} vectorEffect="non-scaling-stroke" style={{ strokeLinecap: "var(--sui-base-icon-dots, round)" as "round" }} />}
    </svg>
  );
}

const focusable = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** The first focusable element after `el` in document order, outside it. */
function nextFocusable(el: HTMLElement): HTMLElement | null {
  for (const candidate of Array.from(document.querySelectorAll<HTMLElement>(focusable))) {
    if (el.contains(candidate)) continue;
    if (el.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_FOLLOWING && candidate.offsetParent !== null) return candidate;
  }
  return null;
}

export interface AlertProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  tone?: Tone;
  /** A short sentence that says what happened. Always shown, so the tone never rests on color alone. */
  title: ReactNode;
  /** The description. */
  children?: ReactNode;
  /** Usually one or two small buttons. */
  actions?: ReactNode;
  /** Shows a dismiss button. Call it to hide the alert yourself, or leave the alert uncontrolled and it hides itself. */
  onDismiss?: () => void;
  /** true announces at once (role="alert"), false waits for a pause (role="status"). Default: true for warning and danger. */
  urgent?: boolean;
  /** Accessible name of the dismiss button. */
  dismissLabel?: string;
  /** Replaces the tone's icon. Keep a shape that says the same thing. */
  icon?: ReactNode;
}

/** A message that stays on the page until it is resolved or dismissed. */
export function Alert({ tone = "info", title, children, actions, onDismiss, urgent, dismissLabel = "Dismiss", icon, className, ...props }: AlertProps) {
  const [hidden, setHidden] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  if (hidden) return null;
  const dismiss = () => {
    // The dismiss button is about to disappear with the alert; move focus on rather than drop it to the page.
    const root = ref.current;
    if (root && root.contains(document.activeElement)) nextFocusable(root)?.focus();
    setHidden(true);
    onDismiss?.();
  };
  const assertive = urgent ?? (tone === "warning" || tone === "danger");
  return (
    <div ref={ref} role={assertive ? "alert" : "status"} className={cx("sui-alert", className)} data-tone={tone} data-compact={children == null ? "true" : "false"} {...props}>
      <span className="sui-alert-icon">{icon ?? <AlertIcon tone={tone} />}</span>
      <div className="sui-alert-content">
        <div className="sui-alert-text">
          <p className="sui-alert-title">{title}</p>
          {children != null && <div className="sui-alert-description">{children}</div>}
        </div>
        {actions != null && <div className="sui-alert-actions">{actions}</div>}
      </div>
      {onDismiss && (
        <button type="button" className="sui-alert-close" aria-label={dismissLabel} onClick={dismiss}>
          <CloseIcon />
        </button>
      )}
    </div>
  );
}
