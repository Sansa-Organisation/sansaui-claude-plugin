"use client";

import { type CSSProperties, type HTMLAttributes, type KeyboardEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Avatar } from "./avatar";
import { cx } from "./lib";
import { Button } from "./button";
import { Textarea } from "./textarea";
import { useLocale } from "./provider";

/** The day as people read it, for machines. toISOString would give the day before to everyone east of London. */
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export interface ChatAuthor {
  id: string;
  name: string;
  src?: string;
}

export interface ChatMessage {
  id: string;
  author: ChatAuthor;
  time: Date;
  body: ReactNode;
}

export interface ChatThreadProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  messages: ChatMessage[];
  /** The author id of the person using it. Their messages sit on the end side. */
  me: string;
  /** Sends what was typed. Without it there is no composer. */
  onSend?: (text: string) => void;
  /** Names of people typing now. */
  typing?: string[];
  /** Messages from one author this close together (ms) share a group. Default 5 minutes. */
  groupWithin?: number;
  formatTime?: (date: Date) => string;
  placeholder?: string;
}

const srOnly: CSSProperties = { position: "absolute", width: 1, height: 1, margin: -1, padding: 0, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap", border: 0 };

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** "Today", "Yesterday", or the date. */
function dayLabel(d: Date, locale: string): string {
  const today = new Date();
  const diff = Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 864e5);
  if (diff === 0 || diff === 1) return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-diff, "day").replace(/^./, (c) => c.toUpperCase());
  return d.toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric", ...(d.getFullYear() !== today.getFullYear() ? { year: "numeric" } : {}) });
}

const timeIn = (locale: string) => (d: Date) => d.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });

type Block = { kind: "day"; date: Date } | { kind: "group"; author: ChatAuthor; messages: ChatMessage[] };

function blocks(messages: ChatMessage[], within: number): Block[] {
  const out: Block[] = [];
  let last: ChatMessage | undefined;
  for (const m of messages) {
    if (!last || dayKey(last.time) !== dayKey(m.time)) out.push({ kind: "day", date: m.time });
    const prev = out[out.length - 1];
    if (prev?.kind === "group" && prev.author.id === m.author.id && m.time.getTime() - last!.time.getTime() <= within) prev.messages.push(m);
    else out.push({ kind: "group", author: m.author, messages: [m] });
    last = m;
  }
  return out;
}

const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Three dots that rise in turn; still under reduced motion. */
function TypingDots() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const dots = Array.from(ref.current?.children ?? []) as HTMLElement[];
    if (reducedMotion() || !dots[0]?.animate) return;
    const anims = dots.map((d, i) =>
      d.animate([{ opacity: 0.35, transform: "translateY(0)" }, { opacity: 1, transform: "translateY(-2px)" }, { opacity: 0.35, transform: "translateY(0)" }], {
        duration: 1200,
        delay: i * 160,
        iterations: Infinity,
        easing: "ease-in-out",
      }),
    );
    return () => anims.forEach((a) => a.cancel());
  }, []);
  return (
    <span ref={ref} className="sui-chat-typing" aria-hidden="true">
      <span className="sui-chat-dot" />
      <span className="sui-chat-dot" />
      <span className="sui-chat-dot" />
    </span>
  );
}

function Composer({ onSend, placeholder }: { onSend: (text: string) => void; placeholder: string }) {
  const [text, setText] = useState("");
  const send = () => {
    if (!text.trim()) return;
    onSend(text.trim());
    setText("");
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter sends; Shift+Enter is a new line; nothing is sent while an input method is still composing.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      send();
    }
  };
  return (
    <form
      className="sui-chat-composer"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <div style={{ flex: "1 1 auto", minWidth: 0 }}>
        <Textarea aria-label={placeholder} placeholder={placeholder} value={text} onValueChange={setText} minRows={1} maxRows={6} onKeyDown={onKeyDown} enterKeyHint="send" />
      </div>
      <Button type="submit" disabled={!text.trim()}>
        Send
      </Button>
    </form>
  );
}

/** A conversation: bubbles grouped by sender, day separators, who is typing, and a composer. */
export function ChatThread({
  messages,
  me,
  onSend,
  typing = [],
  groupWithin = 5 * 60_000,
  formatTime: ownTime,
  placeholder = "Write a message",
  className,
  "aria-label": ariaLabel = "Messages",
  ...props
}: ChatThreadProps) {
  const locale = useLocale();
  const formatTime = ownTime ?? timeIn(locale);
  const logRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const list = blocks(messages, groupWithin);

  // Stay at the newest message unless the person has scrolled up to read.
  useLayoutEffect(() => {
    const el = logRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages.length, typing.length]);

  return (
    <div className={cx("sui-chat", className)} {...props}>
      <div
        ref={logRef}
        className="sui-chat-log"
        role="log"
        aria-label={ariaLabel}
        tabIndex={0}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 32;
        }}
      >
        {list.map((b) =>
          b.kind === "day" ? (
            <div key={`d-${dayKey(b.date)}`} className="sui-chat-day">
              <time dateTime={isoDay(b.date)}>{dayLabel(b.date, locale)}</time>
            </div>
          ) : (
            <div key={`g-${b.messages[0]!.id}`} className={cx("sui-chat-group", b.author.id === me && "sui-chat-group-mine")}>
              {b.author.id !== me && (
                <span className="sui-chat-avatar" aria-hidden="true">
                  <Avatar name={b.author.name} src={b.author.src} role="presentation" />
                </span>
              )}
              <div className="sui-chat-column">
                <div className="sui-chat-meta" aria-hidden="true">
                  {b.author.id !== me && <span>{b.author.name}</span>}
                  <bdi>{formatTime(b.messages[0]!.time)}</bdi>
                </div>
                <div className="sui-chat-stack">
                  {b.messages.map((m) => (
                    <div key={m.id} className={cx("sui-chat-bubble", m.author.id === me && "sui-chat-mine")}>
                      <span style={srOnly}>
                        {m.author.id === me ? "You" : m.author.name}, <time dateTime={m.time.toISOString()}>{formatTime(m.time)}</time>:{" "}
                      </span>
                      {m.body}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ),
        )}
        {typing.length > 0 && (
          <div className="sui-chat-group" aria-hidden="true">
            <span className="sui-chat-avatar" />
            <div className="sui-chat-column">
              <div className="sui-chat-stack">
                <div className="sui-chat-bubble">
                  <TypingDots />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
      <div role="status" style={srOnly}>
        {typing.length === 1 ? `${typing[0]} is typing` : typing.length > 1 ? `${typing.join(", ")} are typing` : ""}
      </div>
      {onSend && <Composer onSend={onSend} placeholder={placeholder} />}
    </div>
  );
}
