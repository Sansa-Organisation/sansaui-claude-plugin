"use client";

import { type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, useRef, useState } from "react";
import { cx } from "./lib";
import { inlineDelta, inlineStep, isRtl } from "./direction";
import { useReducedMotion } from "./reduced-motion";
import { CloseIcon, HeartIcon } from "./icon-set";

export interface CardStackItem {
  id: string;
  /** Names the card for screen readers and in announcements. */
  label: string;
  content: ReactNode;
}

export interface CardStackProps {
  items: CardStackItem[];
  onDecide?: (id: string, decision: "like" | "skip") => void;
  /** Default "Like". */
  likeLabel?: string;
  /** Default "Skip". */
  skipLabel?: string;
  /** Shown when every card is decided. */
  empty?: ReactNode;
  className?: string;
}

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const param = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(`--sui-cardstack-${name}`).trim();
const ms = (s: string, fallback: number) => {
  const n = parseFloat(s);
  return Number.isFinite(n) ? (s.endsWith("ms") || !s.endsWith("s") ? n : n * 1000) : fallback;
};


/**
 * A pile of cards to like or skip one at a time. Swipe the top card right to like it or left to skip it, or use the
 * buttons under the pile, or Left and Right while the top card has focus. Right-to-left pages mirror it: towards the
 * end of the line (left) likes.
 */
export function CardStack({ items, onDecide, likeLabel = "Like", skipLabel = "Skip", empty = "That's every card.", className }: CardStackProps) {
  const [top, setTop] = useState(0);
  const [announce, setAnnounce] = useState("");
  const [dragging, setDragging] = useState(false);
  const stack = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; dx: number; dy: number; id: number } | null>(null);
  const busy = useRef(false);
  const still = useReducedMotion();

  const current = items[top];
  const count = items.length;

  const place = (el: HTMLElement, dx: number, dy: number) => {
    const tilt = parseFloat(param(el, "tilt")) || 0;
    const rot = Math.max(-1, Math.min(1, dx / el.offsetWidth)) * tilt;
    el.style.transform = `translate(${dx}px, ${dy}px) rotate(${rot}deg)`;
    const strength = Math.min(1, Math.abs(dx) / (el.offsetWidth / 3));
    // Towards the end of the line likes: right, or left in right-to-left pages.
    const along = inlineDelta(dx, isRtl(el));
    const like = el.querySelector<HTMLElement>(".sui-cardstack-stamp-like");
    const skip = el.querySelector<HTMLElement>(".sui-cardstack-stamp:not(.sui-cardstack-stamp-like)");
    if (like) like.style.opacity = String(along > 0 ? strength : 0);
    if (skip) skip.style.opacity = String(along < 0 ? strength : 0);
  };

  const decide = (decision: "like" | "skip", refocus: boolean) => {
    const el = card.current;
    if (!current || busy.current) return;
    busy.current = true;
    const finish = () => {
      busy.current = false;
      const next = items[top + 1];
      setTop(top + 1);
      onDecide?.(current.id, decision);
      setAnnounce(`${current.label}: ${decision === "like" ? likeLabel : skipLabel}. ${next ? `Next: ${next.label}, ${top + 2} of ${count}.` : "That was the last card."}`);
      // Keep focus where it was: on the new top card, or on the empty state once the buttons turn off.
      if (refocus || !next) requestAnimationFrame(() => (card.current ?? stack.current?.querySelector<HTMLElement>(".sui-cardstack-empty"))?.focus());
    };
    if (!el || reduced()) return finish();
    const dir = (decision === "like" ? 1 : -1) * (isRtl(el) ? -1 : 1);
    const from = el.style.transform || "translate(0px, 0px) rotate(0deg)";
    const d = drag.current;
    const dy = d ? d.dy : 0;
    const tilt = parseFloat(param(el, "tilt")) || 0;
    if (!d) place(el, dir * 24, 0);
    const anim = el.animate(
      [{ transform: from }, { transform: `translate(${dir * el.offsetWidth * 1.4}px, ${dy + 40}px) rotate(${dir * tilt * 1.6}deg)`, opacity: 0 }],
      { duration: ms(param(el, "exit-duration"), 300), easing: param(el, "exit-easing") || "ease-in", fill: "forwards" },
    );
    anim.onfinish = finish;
    anim.oncancel = finish;
  };

  const springBack = (el: HTMLElement) => {
    const from = el.style.transform;
    el.style.transform = "";
    el.querySelectorAll<HTMLElement>(".sui-cardstack-stamp").forEach((s) => (s.style.opacity = ""));
    if (!from || reduced()) return;
    el.animate([{ transform: from }, { transform: "translate(0px, 0px) rotate(0deg)" }], { duration: ms(param(el, "return-duration"), 400), easing: param(el, "return-easing") || "ease-out" });
  };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (busy.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    drag.current = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, id: e.pointerId };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    d.dx = e.clientX - d.x;
    d.dy = (e.clientY - d.y) * 0.3;
    // Start dragging only once the move is clearly sideways, so vertical page scrolls on touch still work.
    if (!dragging) {
      if (Math.abs(d.dx) < 6 || Math.abs(d.dx) < Math.abs(e.clientY - d.y)) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragging(true);
    }
    place(e.currentTarget, d.dx, d.dy);
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const el = e.currentTarget;
    const wasDragging = dragging;
    setDragging(false);
    if (wasDragging && Math.abs(d.dx) > el.offsetWidth / 3) decide(inlineDelta(d.dx, isRtl(el)) > 0 ? "like" : "skip", document.activeElement === el);
    else if (wasDragging) springBack(el);
    drag.current = null;
  };

  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const by = inlineStep(e.key, isRtl(e.currentTarget));
    if (by === 1) decide("like", true);
    else if (by === -1) decide("skip", true);
    else return;
    e.preventDefault();
  };

  const visible = items.slice(top, top + 3);
  const motion: CSSProperties | undefined = still ? { transition: "none" } : undefined;
  return (
    <div className={cx("sui-cardstack", className)}>
      <div className="sui-cardstack-stack" ref={stack}>
        {visible.length === 0 && <div className="sui-cardstack-empty" tabIndex={-1}>
            {empty}
          </div>}
        {visible.map((item, d) => {
          const isTop = d === 0;
          return (
            <div
              key={item.id}
              ref={isTop ? card : undefined}
              className="sui-cardstack-card"
              style={{ "--_d": d, zIndex: 3 - d, ...motion } as CSSProperties}
              data-dragging={isTop && dragging ? "" : undefined}
              role={isTop ? "group" : undefined}
              aria-roledescription={isTop ? "card" : undefined}
              aria-label={isTop ? `${item.label}, ${top + 1} of ${count}` : undefined}
              aria-hidden={isTop ? undefined : true}
              inert={!isTop}
              tabIndex={isTop ? 0 : undefined}
              aria-keyshortcuts={isTop ? "ArrowLeft ArrowRight" : undefined}
              onPointerDown={isTop ? down : undefined}
              onPointerMove={isTop ? move : undefined}
              onPointerUp={isTop ? up : undefined}
              onPointerCancel={isTop ? up : undefined}
              onKeyDown={isTop ? key : undefined}
            >
              {item.content}
              <span className="sui-cardstack-stamp sui-cardstack-stamp-like" aria-hidden="true">
                {likeLabel}
              </span>
              <span className="sui-cardstack-stamp" aria-hidden="true">
                {skipLabel}
              </span>
            </div>
          );
        })}
      </div>
      <div className="sui-cardstack-actions">
        <button type="button" className="sui-cardstack-action sui-cardstack-skip" aria-label={current ? `${skipLabel} ${current.label}` : skipLabel} disabled={!current} onClick={() => decide("skip", false)}>
          <CloseIcon size={24} />
        </button>
        <button type="button" className="sui-cardstack-action sui-cardstack-like" aria-label={current ? `${likeLabel} ${current.label}` : likeLabel} disabled={!current} onClick={() => decide("like", false)}>
          <HeartIcon size={24} fill="currentColor" />
        </button>
      </div>
      <div className="sui-cardstack-status" role="status">
        {announce}
      </div>
    </div>
  );
}
