"use client";

import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { Avatar, type AvatarProps } from "./avatar";
import { cx } from "./lib";

export type Presence = "online" | "away" | "busy" | "offline";

export const presenceLabel: Record<Presence, string> = { online: "Online", away: "Away", busy: "Busy", offline: "Offline" };

/**
 * Each status has its own shape, so it never rests on color alone (after Fluent's PresenceBadge): a check, a clock,
 * a solid disc, and a hollow ring with a cross. Drawn on a 16px grid; the knockouts use the surface color.
 */
function Glyph({ status }: { status: Presence }) {
  const knock = { fill: "none", stroke: "var(--sui-surface)", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <svg className="sui-statusdot-glyph" viewBox="0 0 16 16" aria-hidden="true">
      {status === "offline" ? (
        <>
          <circle cx="8" cy="8" r="6.75" fill="var(--sui-surface)" stroke="currentColor" strokeWidth="2.5" />
          <path d="M5.9 5.9l4.2 4.2M10.1 5.9l-4.2 4.2" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="8" cy="8" r="8" fill="currentColor" />
          {status === "online" && <path d="M4.75 8.25l2.25 2.25 4.25-4.75" {...knock} />}
          {status === "away" && <path d="M8 4.25V8.5l2.75 1.5" {...knock} />}
        </>
      )}
    </svg>
  );
}

export interface StatusDotProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  status: Presence;
  /** true shows the status as text beside the dot ("Away"); a node shows that text instead. Default: screen readers only. */
  label?: boolean | ReactNode;
}

/** Whether someone is online, away, busy or offline, by shape and color. */
export function StatusDot({ status, label, className, ...props }: StatusDotProps) {
  const text = label === true ? presenceLabel[status] : label || null;
  return (
    <span
      className={cx("sui-statusdot", className)}
      data-status={status}
      data-on="text"
      {...(text ? {} : { role: "img", "aria-label": presenceLabel[status] })}
      {...props}
    >
      <Glyph status={status} />
      {text && <span className="sui-statusdot-label">{text}</span>}
    </span>
  );
}

const avatarSize = { sm: "var(--sui-avatar-size-sm)", md: "var(--sui-avatar-size-md)", lg: "var(--sui-avatar-size-lg)" };

export interface PresenceAvatarProps extends AvatarProps {
  status?: Presence;
}

/** An Avatar with a status dot on its corner. The status joins the avatar's name: "Ada Lovelace, away". */
export function PresenceAvatar({ name, status, size = "md", className, style, ...props }: PresenceAvatarProps) {
  if (!status) return <Avatar name={name} size={size} className={className} style={style} {...props} />;
  return (
    <span
      className={cx("sui-statusdot-anchor", className)}
      role="img"
      aria-label={`${name}, ${presenceLabel[status].toLowerCase()}`}
      style={{ "--_av": avatarSize[size], ...style } as CSSProperties}
    >
      <Avatar name={name} size={size} aria-hidden="true" role="presentation" {...props} />
      <span className="sui-statusdot" data-status={status} data-on="avatar" aria-hidden="true">
        <Glyph status={status} />
      </span>
    </span>
  );
}
