"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { cloneElement, type ComponentProps, createElement, type ReactElement } from "react";

/** What the link gets: the address, the look, the content and the handlers. Spread it onto your router's link. */
export interface RenderLinkProps extends Omit<ComponentProps<"a">, "href"> {
  href: string;
}

/**
 * Your router's own link, in place of a plain one. An element, `<NextLink href="/docs" prefetch={false} />`, which also
 * works from a server component, or a function, `({ href, ...props }) => <RouterLink to={href} {...props} />`.
 */
export type RenderLink = ReactElement | ((props: RenderLinkProps) => ReactElement);

/** A plain link, or the router's link with the same props. What an element already has is kept unless the part sets it too. */
export function linkElement(props: ComponentProps<"a">, renderLink?: RenderLink): ReactElement {
  if (!renderLink) return createElement("a", props);
  // A part passes undefined for what nobody asked for, which would wipe out a value the router's link already has.
  const set = Object.fromEntries(Object.entries(props).filter(([, value]) => value !== undefined)) as ComponentProps<"a">;
  if (typeof renderLink === "function") return renderLink(set as RenderLinkProps);
  return cloneElement(renderLink as ReactElement<object>, mergeProps<"a">(renderLink.props as ComponentProps<"a">, set));
}
