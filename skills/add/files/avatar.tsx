"use client";

import { Avatar as BaseAvatar } from "@base-ui/react/avatar";
import { Children, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { cx } from "./lib";

type Status = "online" | "busy" | "away" | "offline";

export interface AvatarProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  /** Who it is: the initials and the image's alt text come from it. */
  name: string;
  src?: string;
  size?: "sm" | "md" | "lg";
  /** Square is for teams and organizations. */
  shape?: "circle" | "square";
  status?: Status;
}

const statusColor: Record<Status, string | undefined> = { online: "var(--sui-success)", busy: "var(--sui-danger)", away: "var(--sui-warning)", offline: undefined };

/** "Ada Lovelace" becomes "AL"; one word gives its first letter. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "";
  const first = Array.from(words[0]!)[0] ?? "";
  const last = words.length > 1 ? (Array.from(words[words.length - 1]!)[0] ?? "") : "";
  return (first + last).toUpperCase();
}

/** The same name always gets the same of the eight data colors. */
function pick(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return `var(--sui-data-${(h % 8) + 1})`;
}

/** A person or a team: their photo, or their initials while it loads or when there is none. */
export function Avatar({ name, src, size = "md", shape = "circle", status, className, style, ...props }: AvatarProps) {
  const label = status ? `${name}, ${status}` : name;
  return (
    <BaseAvatar.Root
      className={cx("sui-avatar", className)}
      data-size={size}
      data-shape={shape}
      role="img"
      aria-label={label}
      style={{ "--_pick": pick(name), ...style } as CSSProperties}
      {...props}
    >
      {src && <BaseAvatar.Image className="sui-avatar-image" src={src} alt="" />}
      <BaseAvatar.Fallback className="sui-avatar-fallback" aria-hidden="true">
        {initials(name)}
      </BaseAvatar.Fallback>
      {status && <span className="sui-avatar-status" data-status={status} style={{ "--_st": statusColor[status] } as CSSProperties} aria-hidden="true" />}
    </BaseAvatar.Root>
  );
}

export interface AvatarGroupProps extends HTMLAttributes<HTMLDivElement> {
  /** Avatars after this many collapse into a +N avatar. */
  max?: number;
  size?: "sm" | "md" | "lg";
  children: ReactNode;
}

/** Several people at once, overlapping, with a +N for the rest. */
export function AvatarGroup({ max, size = "md", children, className, ...props }: AvatarGroupProps) {
  const all = Children.toArray(children);
  const shown = max != null && all.length > max ? all.slice(0, max) : all;
  const rest = all.length - shown.length;
  return (
    <div className={cx("sui-avatar-group", className)} role="group" {...props}>
      {shown}
      {rest > 0 && (
        <span className="sui-avatar" data-size={size} role="img" aria-label={`${rest} more`}>
          <span className="sui-avatar-fallback" aria-hidden="true">
            <bdi>+{rest}</bdi>
          </span>
        </span>
      )}
    </div>
  );
}
