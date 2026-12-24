"use client";

import { type HTMLAttributes, type ReactNode, useRef, useState } from "react";
import { AlertIcon } from "./alert";
import { cx } from "./lib";
import { CloseIcon } from "./icon-set";
import { handOffFocus } from "./next-focus";

export interface AnnouncementBarProps extends HTMLAttributes<HTMLElement> {
  /** One short sentence. */
  children: ReactNode;
  /** Where "Learn more" goes. */
  href?: string;
  linkLabel?: ReactNode;
  tone?: "info" | "neutral" | "warning";
  /**
   * Shows a dismiss button. Remember the dismissal yourself (local storage, a cookie, the account) and stop rendering
   * the bar next time; SansaUI stores nothing.
   */
  onDismiss?: () => void;
  /** Controls whether the bar shows. Without it, the bar hides itself once dismissed. */
  open?: boolean;
  dismissLabel?: string;
  /** Replaces the tone's icon. */
  icon?: ReactNode;
}

/** News for everyone, in a strip across the top of the page. */
export function AnnouncementBar({ children, href, linkLabel = "Learn more", tone = "info", onDismiss, open, dismissLabel = "Dismiss announcement", icon, className, ...props }: AnnouncementBarProps) {
  const [dismissed, setDismissed] = useState(false);
  const ref = useRef<HTMLElement>(null);
  if (open === false || (open === undefined && dismissed)) return null;
  const dismiss = () => {
    handOffFocus(ref.current);
    if (open === undefined) setDismissed(true);
    onDismiss?.();
  };
  return (
    <section ref={ref} aria-label="Announcement" className={cx("sui-announcement", className)} data-tone={tone} {...props}>
      <div className="sui-announcement-inner">
        <span className="sui-announcement-icon">{icon ?? <AlertIcon tone={tone === "warning" ? "warning" : "info"} />}</span>
        <p className="sui-announcement-text">{children}</p>
        {href && (
          <a className="sui-announcement-link" href={href}>
            {linkLabel}
          </a>
        )}
      </div>
      {onDismiss && (
        <button type="button" className="sui-announcement-close" aria-label={dismissLabel} onClick={dismiss}>
          <CloseIcon />
        </button>
      )}
    </section>
  );
}
