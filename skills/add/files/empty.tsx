"use client";

import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "./lib";

export interface EmptyStateProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** A line icon, shown in the influence's media box. Decorative. */
  icon?: ReactNode;
  /** A picture instead of an icon, scaled to the influence's illustration height. Decorative unless you label it. */
  illustration?: ReactNode;
  /** What is empty, in sentence case. */
  title: ReactNode;
  /** Why, and what will appear here. */
  description?: ReactNode;
  /** Usually one primary button and at most one more. */
  actions?: ReactNode;
  /** The title's heading level. Default 3. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  /** Draws the influence's outline around the region. */
  outlined?: boolean;
}

/** What a view says when it has nothing to show yet, and what to do next. */
export function EmptyState({ icon, illustration, title, description, actions, headingLevel = 3, outlined, className, ...props }: EmptyStateProps) {
  const H = `h${headingLevel}` as const;
  return (
    <section className={cx("sui-empty", className)} data-outlined={outlined ? "true" : "false"} {...props}>
      {illustration != null ? (
        <div className="sui-empty-illustration" aria-hidden="true">
          {illustration}
        </div>
      ) : (
        icon != null && (
          <div className="sui-empty-media" aria-hidden="true">
            {icon}
          </div>
        )
      )}
      <H className="sui-empty-title">{title}</H>
      {description != null && <p className="sui-empty-description">{description}</p>}
      {actions != null && <div className="sui-empty-actions">{actions}</div>}
    </section>
  );
}
