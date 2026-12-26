"use client";

import { type HTMLAttributes, type KeyboardEvent, type ReactNode, useId, useRef, useState } from "react";
import { Avatar } from "./avatar";
import { Button } from "./button";
import { Textarea } from "./textarea";
import { defaultLocale } from "./locale";
import { type PageClock, usePageClock } from "./page-clock";
import { useLocale } from "./provider";

export interface CommentData {
  id: string;
  author: { name: string; src?: string };
  /** A Date is shown relative to now in the reader's language; a string is shown as given (then also set dateTime). */
  time: Date | string;
  dateTime?: string;
  body: ReactNode;
  /** Shown one level in. Replies to replies are shown at that same level. */
  replies?: CommentData[];
}

export interface CommentThreadProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  comments: CommentData[];
  /** Sends a reply (parentId) or a new comment (null). Without it there is no composer and no Reply. */
  onReply?: (parentId: string | null, text: string) => void;
  /** The current person, shown beside the new-comment box. */
  me?: { name: string; src?: string };
  formatTime?: (date: Date) => string;
  placeholder?: string;
}

const units: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 31536e6],
  ["month", 2592e6],
  ["week", 6048e5],
  ["day", 864e5],
  ["hour", 36e5],
  ["minute", 6e4],
];

/** "3 hours ago", "yesterday", "this minute", in the given language. */
export function relativeTime(date: Date, now = Date.now(), locale: string = defaultLocale): string {
  const diff = date.getTime() - now;
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  for (const [unit, ms] of units) if (Math.abs(diff) >= ms) return rtf.format(Math.round(diff / ms), unit);
  return rtf.format(0, "minute");
}

function Composer({ label, onSend, onCancel, autoFocus, placeholder }: { label: string; onSend: (text: string) => void; onCancel?: () => void; autoFocus?: boolean; placeholder?: string }) {
  const [text, setText] = useState("");
  const send = () => {
    if (!text.trim()) return;
    onSend(text.trim());
    setText("");
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    } else if (e.key === "Escape" && onCancel) {
      e.preventDefault();
      onCancel();
    }
  };
  return (
    <form
      className="sui-comment-composer"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <Textarea aria-label={label} value={text} onValueChange={setText} minRows={2} maxRows={8} autoFocus={autoFocus} placeholder={placeholder} onKeyDown={onKeyDown} />
      <div className="sui-comment-composer-actions">
        {onCancel && (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" size="sm" disabled={!text.trim()}>
          {onCancel ? "Reply" : "Comment"}
        </Button>
      </div>
    </form>
  );
}

function Comment({ c, parentId, thread }: { c: CommentData; parentId: string; thread: Pick<CommentThreadProps, "onReply" | "formatTime"> & Pick<PageClock, "now" | "zone"> & { open: string | null; setOpen: (id: string | null) => void } }) {
  const locale = useLocale();
  const authorId = useId();
  const replyRef = useRef<HTMLButtonElement>(null);
  const date = c.time instanceof Date ? c.time : null;
  const iso = date ? date.toISOString() : (c.dateTime ?? (c.time as string));
  const shown = date ? (thread.formatTime ? thread.formatTime(date) : relativeTime(date, thread.now, locale)) : (c.time as string);
  const replying = thread.open === c.id;
  const close = () => {
    thread.setOpen(null);
    requestAnimationFrame(() => replyRef.current?.focus());
  };
  return (
    <li className="sui-comment-item">
      <span className="sui-comment-avatar">
        <Avatar name={c.author.name} src={c.author.src} aria-hidden="true" role="presentation" />
      </span>
      <article className="sui-comment-main" aria-labelledby={authorId}>
        <div className="sui-comment-box">
          <div className="sui-comment-header">
            <span id={authorId} className="sui-comment-author">
              {c.author.name}
            </span>
            <time className="sui-comment-time" dateTime={iso} title={date ? date.toLocaleString(locale, { timeZone: thread.zone }) : undefined}>
              <bdi>{shown}</bdi>
            </time>
          </div>
          <div className="sui-comment-body">{typeof c.body === "string" ? <bdi>{c.body}</bdi> : c.body}</div>
        </div>
        {thread.onReply && (
          <div className="sui-comment-actions">
            <button ref={replyRef} type="button" className="sui-comment-action" aria-expanded={replying} onClick={() => (replying ? close() : thread.setOpen(c.id))}>
              Reply
            </button>
          </div>
        )}
        {replying && thread.onReply && (
          <Composer
            label={`Reply to ${c.author.name}`}
            autoFocus
            onCancel={close}
            onSend={(text) => {
              thread.onReply!(parentId, text);
              close();
            }}
          />
        )}
      </article>
    </li>
  );
}

/** Replies to replies are lifted to the first level in, in time order as given. */
const flatten = (list: CommentData[] = []): CommentData[] => list.flatMap((r) => [r, ...flatten(r.replies)]);

/** A discussion: comments, replies one level in, and a box to add to it. */
export function CommentThread({ comments, onReply, me, formatTime, placeholder = "Add a comment", className, "aria-label": ariaLabel = "Comments", ...props }: CommentThreadProps) {
  const [open, setOpen] = useState<string | null>(null);
  const { now, zone, mark } = usePageClock(undefined, 60_000);
  const thread = { onReply, formatTime, now, zone, open, setOpen };
  return (
    <section {...mark} aria-label={ariaLabel} className={className} {...props}>
      <ol className="sui-comment">
        {comments.map((c) => {
          const replies = flatten(c.replies);
          return [
            <Comment key={c.id} c={c} parentId={c.id} thread={thread} />,
            replies.length > 0 && (
              <li key={`${c.id}-replies`} className="sui-comment-replies-wrap" style={{ listStyle: "none" }}>
                <ol className="sui-comment-replies" aria-label={`Replies to ${c.author.name}`}>
                  {replies.map((r) => (
                    <Comment key={r.id} c={r} parentId={c.id} thread={thread} />
                  ))}
                </ol>
              </li>
            ),
          ];
        })}
      </ol>
      {onReply && (
        <div className="sui-comment-item">
          <span className="sui-comment-avatar">{me && <Avatar name={me.name} src={me.src} aria-hidden="true" role="presentation" />}</span>
          <Composer label={placeholder} placeholder={placeholder} onSend={(text) => onReply(null, text)} />
        </div>
      )}
    </section>
  );
}
