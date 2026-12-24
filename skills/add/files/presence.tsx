"use client";

import { Popover as BasePopover } from "@base-ui/react/popover";
import type { CSSProperties, HTMLAttributes } from "react";
import { cx } from "./lib";
import { useSansa } from "./provider";
import { type Presence, PresenceAvatar, presenceLabel, StatusDot } from "./statusdot";

export interface PresencePerson {
  name: string;
  src?: string;
  status?: Presence;
}

export interface PresenceStackProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  people: PresencePerson[];
  /** Avatars after this many collapse into +N, which lists the rest. Default 4. */
  max?: number;
  size?: "sm" | "md" | "lg";
  /** The group's accessible name. */
  label?: string;
}

const avatarSize = { sm: "var(--sui-avatar-size-sm)", md: "var(--sui-avatar-size-md)", lg: "var(--sui-avatar-size-lg)" };

/** Who is here: overlapping avatars with status dots, and the rest behind a +N button. */
export function PresenceStack({ people, max = 4, size = "md", label = "People here", className, style, ...props }: PresenceStackProps) {
  const { container } = useSansa();
  // Never collapse a single person into "+1": show them instead.
  const cut = people.length > max + 1 ? max : people.length;
  const shown = people.slice(0, cut);
  const rest = people.slice(cut);
  return (
    <div role="group" aria-label={label} className={cx("sui-presence", className)} style={{ "--_av": avatarSize[size], ...style } as CSSProperties} {...props}>
      {shown.map((p, i) => (
        <span key={`${p.name}-${i}`} className="sui-presence-item" style={{ zIndex: shown.length + 1 - i }}>
          <PresenceAvatar name={p.name} src={p.src} status={p.status} size={size} />
        </span>
      ))}
      {rest.length > 0 && (
        <BasePopover.Root>
          <span className="sui-presence-item">
            <BasePopover.Trigger className="sui-presence-more" aria-label={`${rest.length} more ${rest.length === 1 ? "person" : "people"}`}>
              <bdi>+{rest.length}</bdi>
            </BasePopover.Trigger>
          </span>
          <BasePopover.Portal container={container}>
            <BasePopover.Positioner className="sui-popover-positioner" side="bottom" align="start" sideOffset={8} collisionPadding={8}>
              <BasePopover.Popup className="sui-popover" aria-label={`${rest.length} more`}>
                <ul className="sui-presence-list">
                  {rest.map((p, i) => (
                    <li key={`${p.name}-${i}`} className="sui-presence-row">
                      <span aria-hidden="true" style={{ display: "inline-flex" }}>
                        <PresenceAvatar name={p.name} src={p.src} status={p.status} size="sm" />
                      </span>
                      <span className="sui-presence-name">{p.name}</span>
                      {p.status && (
                        <span className="sui-presence-status">
                          <StatusDot status={p.status} label={presenceLabel[p.status]} />
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </BasePopover.Popup>
            </BasePopover.Positioner>
          </BasePopover.Portal>
        </BasePopover.Root>
      )}
    </div>
  );
}
