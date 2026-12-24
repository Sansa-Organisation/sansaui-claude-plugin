"use client";

import { type CSSProperties, type HTMLAttributes, isValidElement, type ReactNode } from "react";
import { cx } from "./lib";
import { useSansa } from "./provider";

type Tone = "neutral" | "accent" | "success" | "warning" | "danger" | "info";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
  /** Leave out for the influence's own default: a quiet fill, a solid fill (Fluent, shadcn) or an outline (Primer). */
  appearance?: "soft" | "solid" | "outline";
  /** A small dot in the tone before the label. */
  dot?: boolean;
  children?: ReactNode;
}

/** Names a status or category in a word or two. */
export function Badge({ tone = "neutral", appearance, dot, className, children, ...props }: BadgeProps) {
  const { behavior } = useSansa();
  return (
    <span className={cx("sui-badge", className)} data-tone={tone} data-appearance={appearance ?? behavior.badgeAppearance ?? "soft"} {...props}>
      {dot && <span className="sui-badge-dot" aria-hidden="true" />}
      {children}
    </span>
  );
}

export interface CountBadgeProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  count?: number;
  /** Above this it shows max+. Default 99. */
  max?: number;
  /** Show a 0 instead of hiding the badge. */
  showZero?: boolean;
  /** A dot with no number. */
  dot?: boolean;
  /** The element it sits on, such as an icon button. Without it the count stands inline. */
  children?: ReactNode;
}

/** A ghost icon button shows only its icon, so the badge goes on the icon and not on a corner nobody can see. Looks through wrappers such as a Tooltip. */
function isBareIcon(node: ReactNode, depth = 0): boolean {
  if (!isValidElement<{ variant?: string; iconOnly?: boolean; children?: ReactNode }>(node) || depth > 3) return false;
  return node.props.iconOnly ? node.props.variant === "ghost" : isBareIcon(node.props.children, depth + 1);
}

/** How many are waiting, or a dot. Put it on an element by wrapping it. */
export function CountBadge({ count = 0, max = 99, showZero, dot, children, className, ...props }: CountBadgeProps) {
  const visible = dot || count > 0 || showZero;
  const badge = visible ? (
    // A label replaces the number for screen readers ("3 unread"); aria-label needs a role on a span, so it is an image.
    <span className={cx("sui-badge-count", className)} role={props["aria-label"] ? "img" : undefined} {...props}>
      {dot ? null : count > max ? `${max}+` : count}
    </span>
  ) : null;
  if (children == null) return badge;
  return (
    <span className="sui-badge-anchor" style={isBareIcon(children) ? ({ "--_in": "calc(50% - 13px)" } as CSSProperties) : undefined}>
      {children}
      {badge && <span className="sui-badge-corner">{badge}</span>}
    </span>
  );
}
