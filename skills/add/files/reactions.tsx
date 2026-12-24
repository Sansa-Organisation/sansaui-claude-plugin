"use client";

import { Popover as BasePopover } from "@base-ui/react/popover";
import { type HTMLAttributes, type KeyboardEvent, useRef, useState } from "react";
import { cx } from "./lib";
import { useSansa } from "./provider";
import { SmileAddIcon } from "./icon-set";

export interface Reaction {
  emoji: string;
  /** What screen readers call it, e.g. "Thumbs up". */
  label: string;
  count: number;
  /** Whether the current person has reacted with it. */
  reacted?: boolean;
}

export interface ReactionsProps extends Omit<HTMLAttributes<HTMLDivElement>, "onToggle"> {
  reactions: Reaction[];
  onToggle: (emoji: string) => void;
  /** The set the add button offers. */
  choices?: { emoji: string; label: string }[];
  /** Names the group. */
  label?: string;
  addLabel?: string;
  /** How a reaction is read: default "Heart, 3 reactions". */
  describe?: (r: Reaction) => string;
}

/** A small, fixed set; no emoji picker dependency. */
export const REACTION_CHOICES = [
  { emoji: "👍", label: "Thumbs up" },
  { emoji: "👎", label: "Thumbs down" },
  { emoji: "😄", label: "Laugh" },
  { emoji: "🎉", label: "Hooray" },
  { emoji: "😕", label: "Confused" },
  { emoji: "❤️", label: "Heart" },
  { emoji: "🚀", label: "Rocket" },
  { emoji: "👀", label: "Eyes" },
];

const COLUMNS = 4;

const plural = (n: number) => `${n} ${n === 1 ? "reaction" : "reactions"}`;

/**
 * Emoji reactions with counts. Each is a toggle button named with its reaction and count; the add button opens a
 * small fixed set, moved through with the arrow keys.
 */
export function Reactions({
  reactions,
  onToggle,
  choices = REACTION_CHOICES,
  label = "Reactions",
  addLabel = "Add reaction",
  describe = (r) => `${r.label}, ${plural(r.count)}`,
  className,
  ...props
}: ReactionsProps) {
  const { container } = useSansa();
  const [open, setOpen] = useState(false);
  const [said, setSaid] = useState("");
  const [active, setActive] = useState(0);
  const options = useRef<(HTMLButtonElement | null)[]>([]);
  const shown = reactions.filter((r) => r.count > 0);

  const toggle = (emoji: string) => {
    const r = reactions.find((x) => x.emoji === emoji);
    const name = r?.label ?? choices.find((c) => c.emoji === emoji)?.label ?? emoji;
    const was = !!r?.reacted;
    const count = (r?.count ?? 0) + (was ? -1 : 1);
    setSaid(`${was ? "Removed" : "Added"} ${name}, ${plural(count)}`);
    onToggle(emoji);
  };

  const move = (e: KeyboardEvent) => {
    const last = choices.length - 1;
    const step: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLUMNS, ArrowUp: -COLUMNS };
    let next = active;
    if (e.key in step) next = Math.min(last, Math.max(0, active + step[e.key]!));
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    else return;
    e.preventDefault();
    setActive(next);
    options.current[next]?.focus();
  };

  return (
    <div role="group" aria-label={label} className={cx("sui-reactions", className)} {...props}>
      {shown.map((r) => (
        <button key={r.emoji} type="button" className="sui-reactions-item" aria-pressed={!!r.reacted} data-checked={r.reacted || undefined} aria-label={describe(r)} onClick={() => toggle(r.emoji)}>
          <span className="sui-reactions-emoji" aria-hidden="true">
            {r.emoji}
          </span>
          <span className="sui-reactions-count" aria-hidden="true">
            {r.count}
          </span>
        </button>
      ))}
      <BasePopover.Root
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) setActive(0);
        }}
      >
        <BasePopover.Trigger className="sui-reactions-item" aria-label={addLabel}>
          <SmileAddIcon />
        </BasePopover.Trigger>
        <BasePopover.Portal container={container}>
          <BasePopover.Positioner className="sui-reactions-positioner" side="top" align="start" sideOffset={6} collisionPadding={8}>
            <BasePopover.Popup className="sui-reactions-picker" aria-label={addLabel} initialFocus={() => options.current[0] ?? true} onKeyDown={move}>
              {choices.map((c, i) => {
                const on = !!reactions.find((r) => r.emoji === c.emoji)?.reacted;
                return (
                  <button
                    key={c.emoji}
                    ref={(el) => {
                      options.current[i] = el;
                    }}
                    type="button"
                    className="sui-reactions-option"
                    tabIndex={i === active ? 0 : -1}
                    aria-label={c.label}
                    aria-pressed={on}
                    data-checked={on || undefined}
                    onFocus={() => setActive(i)}
                    onClick={() => {
                      toggle(c.emoji);
                      setOpen(false);
                    }}
                  >
                    <span aria-hidden="true">{c.emoji}</span>
                  </button>
                );
              })}
            </BasePopover.Popup>
          </BasePopover.Positioner>
        </BasePopover.Portal>
      </BasePopover.Root>
      <span className="sui-reactions-status" role="status" aria-live="polite">
        {said}
      </span>
    </div>
  );
}
