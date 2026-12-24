"use client";

import { type AnchorHTMLAttributes, type HTMLAttributes, type ReactNode, useId } from "react";
import { cx } from "./lib";
import { linkElement, type RenderLink } from "./render-link";

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** With href it becomes the card's one link. */
  title?: ReactNode;
  /** A line under the title. */
  description?: ReactNode;
  /** At the end of the header, such as a menu button. Not allowed on a clickable card. */
  action?: ReactNode;
  /** Actions or metadata. On a clickable card, metadata only. */
  footer?: ReactNode;
  /** Makes the whole card one link: the title is the link, and its hit area covers the card. */
  href?: string;
  /** Extra props for the link, such as target or onClick for client-side routing. */
  linkProps?: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "className">;
  /** Your router's link: an element such as `<NextLink href="/docs" />`, or a function that gets the link's props. */
  renderLink?: RenderLink;
  /** The title's heading level. Default 3. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  children?: ReactNode;
}

/**
 * Groups content about one subject. A clickable card is one link named by its title, so it must not hold other
 * controls: put actions on a card without href instead.
 */
export function Card({ title, description, action, footer, href, linkProps, renderLink, headingLevel = 3, className, children, ...props }: CardProps) {
  const titleId = useId();
  const H = `h${headingLevel}` as const;
  const clickable = href != null;
  if (clickable && action != null && typeof console !== "undefined") console.warn("SansaUI Card: a card with href is one link; its action is not rendered. Use a card without href for actions.");
  const hasHeader = title != null || description != null || (!clickable && action != null);
  return (
    <article className={cx("sui-card", className)} data-interactive={clickable ? "true" : "false"} aria-labelledby={title != null ? titleId : undefined} {...props}>
      {hasHeader && (
        <div className="sui-card-header">
          <div className="sui-card-heading">
            {title != null && (
              <H className="sui-card-title" id={titleId}>
                {clickable ? linkElement({ className: "sui-card-link", href, ...linkProps, children: title }, renderLink) : title}
              </H>
            )}
            {description != null && <p className="sui-card-description">{description}</p>}
          </div>
          {!clickable && action != null && <div className="sui-card-action">{action}</div>}
        </div>
      )}
      {children != null && <div className="sui-card-body">{children}</div>}
      {footer != null && <div className="sui-card-footer">{footer}</div>}
    </article>
  );
}
