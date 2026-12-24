"use client";

import { type ComponentProps, forwardRef } from "react";
import { cx } from "./lib";
import { ExternalIcon } from "./icon-set";
import { linkElement, type RenderLink } from "./render-link";

export interface LinkProps extends ComponentProps<"a"> {
  /** A link inside running text. It is underlined where the influence underlines inline links. */
  inline?: boolean;
  /** Opens in a new tab, tells screen readers so, and shows an arrow where the influence has one. */
  external?: boolean;
  /** Read after the link text on external links. */
  externalLabel?: string;
  /** The app knows the reader has been there, such as a read article. Styled as visited where the influence has a visited color. */
  visited?: boolean;
  /** Your router's link: an element such as `<NextLink href="/docs" />`, or a function that gets the link's props. */
  renderLink?: RenderLink;
}

/**
 * A text link, standalone or inline in a sentence. When it underlines, what it looks like on hover and how focus shows
 * come from the influence.
 */
export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { inline = false, external = false, externalLabel = "opens in a new tab", visited, renderLink, className, children, target, rel, ...props },
  ref,
) {
  return linkElement(
    {
      ref,
      className: cx("sui-link", className),
      "data-kind": inline ? "inline" : "standalone",
      "data-visited": visited ? "true" : undefined,
      target: external ? (target ?? "_blank") : target,
      rel: external ? (rel ?? "noopener noreferrer") : rel,
      ...props,
      children: external ? (
        <>
          {children}
          <span className="sui-link-hint">{` (${externalLabel})`}</span>
          <ExternalIcon className="sui-link-icon" />
        </>
      ) : (
        children
      ),
    } as ComponentProps<"a">,
    renderLink,
  );
});
