"use client";

import { Button as BaseButton } from "@base-ui/react/button";
import { cx, playEffect } from "./lib";
import { type ComponentProps, forwardRef, type PointerEvent, type ReactNode, type Ref } from "react";
import { linkElement, type RenderLink } from "./render-link";

export interface ButtonProps extends ComponentProps<typeof BaseButton> {
  /** Danger is for actions that destroy something, such as delete. */
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  /** Shows only an icon: as wide as it is tall, with the icon centered. Give it an aria-label. */
  iconOnly?: boolean;
}

/** With an address, the button is a real link with the button's look. It takes a link's props, such as target, rel and download. */
export interface ButtonLinkProps extends Omit<ComponentProps<"a">, "href" | "type"> {
  /** Where it goes. */
  href: string;
  /** Your router's link: an element such as `<NextLink href="/pricing" />`, or a function that gets the link's props. */
  renderLink?: RenderLink;
  /** Takes the address away and tells screen readers the link is off. */
  disabled?: boolean;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  iconOnly?: boolean;
}

/** The plain button comes last, so ComponentProps<typeof Button> is still the button's own props. */
interface ButtonComponent {
  (props: ButtonLinkProps): ReactNode;
  (props: Omit<ButtonProps, "ref"> & { ref?: Ref<HTMLButtonElement> }): ReactNode;
}

/**
 * A button. Its press feedback (darken, dim, squash, ripple or wave) comes from the influence. With href it is a link
 * that looks like one, for going to another page.
 */
export const Button: ButtonComponent = forwardRef<HTMLButtonElement | HTMLAnchorElement, ButtonProps | ButtonLinkProps>(function Button(
  { variant = "primary", size = "md", iconOnly = false, className, onPointerDown, ...props },
  ref,
) {
  const look = {
    className: cx("sui-button", iconOnly && "sui-button-square", className),
    "data-variant": variant,
    "data-size": size,
    // One handler for both elements, so it is typed as neither.
    // biome-ignore lint/suspicious/noExplicitAny: see above
    onPointerDown: (e: PointerEvent<any>) => {
      playEffect(e.currentTarget, e);
      (onPointerDown as ((e: PointerEvent) => void) | undefined)?.(e);
    },
  };
  if ("href" in props && props.href != null) {
    const { href, renderLink, disabled, ...link } = props;
    // A link can't be disabled in HTML. Without an address it is out of the Tab order, and the role keeps it announced as a link.
    if (disabled) return linkElement({ ref: ref as Ref<HTMLAnchorElement>, ...look, ...link, onClick: undefined, role: "link", "aria-disabled": true, "data-disabled": "" } as ComponentProps<"a">);
    return linkElement({ ref: ref as Ref<HTMLAnchorElement>, ...look, href, ...link }, renderLink);
  }
  return <BaseButton ref={ref as Ref<HTMLButtonElement>} {...look} {...(props as ButtonProps)} />;
});

export { cx };
