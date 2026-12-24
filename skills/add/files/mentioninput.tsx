"use client";

import { Field as BaseField } from "@base-ui/react/field";
import { type KeyboardEvent, type ReactNode, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cx } from "./lib";
import { placeUnderLine } from "./floating";
import { useDir, useSansa } from "./provider";

export interface MentionSuggestion {
  id: string;
  label: string;
  /** Secondary text, such as a handle. */
  detail?: string;
}

export interface Mention {
  id: string;
  label: string;
  /** Where the mention sits in the text, trigger included; end is exclusive. */
  start: number;
  end: number;
}

export interface MentionInputProps {
  label?: ReactNode;
  description?: ReactNode;
  /** Shown when invalid. */
  error?: ReactNode;
  invalid?: boolean;
  disabled?: boolean;
  suggestions: MentionSuggestion[];
  value?: string;
  defaultValue?: string;
  /** The text and the mentions in it. */
  onValueChange?: (text: string, mentions: Mention[]) => void;
  /** Mentions in defaultValue, by range. */
  defaultMentions?: Mention[];
  /** The character that opens suggestions. */
  trigger?: string;
  /** Help read with the field; null leaves it out. Default: "Type @ to mention someone." with the trigger. */
  hint?: ReactNode;
  /** Key presses in the field. Runs after the suggestion list has taken its keys: those arrive with defaultPrevented. */
  onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  minRows?: number;
  maxRows?: number;
  placeholder?: string;
  name?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  "aria-label"?: string;
}

/** Moves mention ranges through an edit; a mention the edit touches turns back into plain text. */
function shift(mentions: Mention[], before: string, after: string): Mention[] {
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  let tail = 0;
  while (tail < before.length - start && tail < after.length - start && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail++;
  const end = before.length - tail;
  const delta = after.length - before.length;
  return mentions.flatMap((m) => (m.end <= start ? [m] : m.start >= end ? [{ ...m, start: m.start + delta, end: m.end + delta }] : []));
}

/** The query after the trigger, when the caret ends one: "@ma|" gives "ma". */
function queryAt(text: string, caret: number, trigger: string, mentions: Mention[]) {
  const head = text.slice(0, caret);
  const at = head.lastIndexOf(trigger);
  if (at < 0) return null;
  if (at > 0 && !/\s|[([{"'“‘]/.test(head[at - 1]!)) return null;
  const query = head.slice(at + trigger.length);
  if (/\s/.test(query) || query.length > 30) return null;
  if (mentions.some((m) => at >= m.start && at < m.end)) return null;
  return { at, query };
}

/** Text in which @ suggests people; a chosen person becomes a mention, removed whole by Backspace. */
export function MentionInput({
  label,
  description,
  error,
  invalid,
  disabled,
  suggestions,
  value: valueProp,
  defaultValue = "",
  onValueChange,
  defaultMentions = [],
  trigger = "@",
  hint,
  onKeyDown: onKeyDownProp,
  minRows = 3,
  maxRows = 8,
  placeholder,
  name,
  size = "md",
  className,
  "aria-label": ariaLabel,
}: MentionInputProps) {
  const { influence, platform, container } = useSansa();
  const dir = useDir();
  const id = useId();
  const [own, setOwn] = useState(defaultValue);
  const text = valueProp ?? own;
  const [mentions, setMentions] = useState<Mention[]>(defaultMentions);
  const [query, setQuery] = useState<{ at: number; query: string } | null>(null);
  const [active, setActive] = useState(0);
  const [dismissed, setDismissed] = useState<number | null>(null);
  const [anchor, setAnchor] = useState<{ left: number; top: number; above: boolean } | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const caret = useRef<number | null>(null);
  const lastText = useRef(text);

  // A text set from outside moves the mentions as an edit would.
  if (lastText.current !== text) {
    const moved = shift(mentions, lastText.current, text);
    lastText.current = text;
    if (moved.length !== mentions.length || moved.some((m, i) => m.start !== mentions[i]!.start)) setMentions(moved);
  }

  const matches = useMemo(() => {
    if (!query) return [];
    const q = query.query.toLowerCase();
    const starts = suggestions.filter((s) => s.label.toLowerCase().startsWith(q) || s.detail?.toLowerCase().startsWith(q));
    const contains = suggestions.filter((s) => !starts.includes(s) && (s.label.toLowerCase().includes(q) || s.detail?.toLowerCase().includes(q)));
    return [...starts, ...contains].slice(0, 8);
  }, [query, suggestions]);
  const open = !!query && dismissed !== query.at && matches.length > 0 && !disabled;
  const activeIndex = Math.min(active, matches.length - 1);

  const update = (next: string, nextMentions: Mention[]) => {
    lastText.current = next;
    setMentions(nextMentions);
    if (valueProp === undefined) setOwn(next);
    onValueChange?.(next, nextMentions);
  };

  const look = (el: HTMLTextAreaElement, current = mentions) => {
    const q = el.selectionStart === el.selectionEnd ? queryAt(el.value, el.selectionStart, trigger, current) : null;
    setQuery((old) => (old?.at === q?.at && old?.query === q?.query ? old : q));
    if (!q || q.at !== query?.at) setActive(0);
  };

  const insert = (s: MentionSuggestion) => {
    if (!query) return;
    const token = `${trigger}${s.label}`;
    const end = query.at + trigger.length + query.query.length;
    const following = text.slice(end);
    const space = following.startsWith(" ") ? "" : " ";
    const next = text.slice(0, query.at) + token + space + following;
    const kept = shift(mentions, text, next).filter((m) => m.end <= query.at || m.start >= query.at + token.length);
    const added = { id: s.id, label: s.label, start: query.at, end: query.at + token.length };
    update(next, [...kept, added].sort((a, b) => a.start - b.start));
    caret.current = query.at + token.length + 1;
    setQuery(null);
    setSaid(`Mentioned ${s.label}`);
  };

  const [said, setSaid] = useState("");
  useEffect(() => {
    if (open) setSaid(`${matches.length} ${matches.length === 1 ? "suggestion" : "suggestions"}`);
  }, [open, matches.length]);

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    handleKey(e);
    onKeyDownProp?.(e);
  };

  const handleKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    if (open) {
      if (e.key === "ArrowDown") return e.preventDefault(), setActive((activeIndex + 1) % matches.length);
      if (e.key === "ArrowUp") return e.preventDefault(), setActive((activeIndex - 1 + matches.length) % matches.length);
      if (e.key === "Home" && e.ctrlKey) return e.preventDefault(), setActive(0);
      if ((e.key === "Enter" && !e.shiftKey) || e.key === "Tab") return e.preventDefault(), insert(matches[activeIndex]!);
      if (e.key === "Escape") return e.preventDefault(), e.stopPropagation(), setDismissed(query!.at);
    }
    // Backspace at a mention's end, or Delete at its start, removes it whole.
    const pos = el.selectionStart;
    if (el.selectionStart !== el.selectionEnd || e.altKey || e.metaKey || e.ctrlKey) return;
    const hit = e.key === "Backspace" ? mentions.find((m) => pos > m.start && pos <= m.end) : e.key === "Delete" ? mentions.find((m) => pos >= m.start && pos < m.end) : undefined;
    if (hit) {
      e.preventDefault();
      const next = text.slice(0, hit.start) + text.slice(hit.end);
      update(next, shift(mentions.filter((m) => m !== hit), text, next));
      caret.current = hit.start;
      setSaid(`Removed ${hit.label}`);
    }
  };

  // Height follows the content between minRows and maxRows, as the textarea's does.
  const fit = useCallback(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    const cs = getComputedStyle(el);
    const line = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
    const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const max = line * Math.max(maxRows, minRows) + pad;
    el.style.height = `${Math.min(Math.max(el.scrollHeight, line * minRows + pad), max)}px`;
    el.style.overflowY = el.scrollHeight > max + 1 ? "auto" : "hidden";
    if (layer.current) layer.current.scrollTop = el.scrollTop;
  }, [minRows, maxRows]);
  useLayoutEffect(fit, [fit, text, influence, platform, size]);

  useLayoutEffect(() => {
    if (caret.current != null && area.current) area.current.setSelectionRange(caret.current, caret.current), (caret.current = null), look(area.current);
  });

  // The list floats in the provider's portal, so a parent with hidden overflow can't clip it. It opens under the line
  // with the trigger, starting at the trigger (its end edge in right-to-left text); with no room below it flips above
  // the line, and it stays inside the viewport. It follows the field through scrolling and resizing.
  const place = useCallback(() => {
    if (!marker.current || !area.current) return setAnchor(null);
    const line = parseFloat(getComputedStyle(area.current).lineHeight) || 20;
    setAnchor(
      placeUnderLine({
        marker: marker.current.getBoundingClientRect(),
        field: area.current.getBoundingClientRect(),
        line,
        w: popup.current?.offsetWidth ?? 240,
        h: popup.current?.offsetHeight ?? 0,
        vw: window.innerWidth,
        vh: window.innerHeight,
        rtl: dir === "rtl",
      }),
    );
  }, [dir]);
  useLayoutEffect(() => {
    if (!open) return setAnchor(null);
    place();
  }, [open, query?.at, text, matches.length, place]);
  useEffect(() => {
    if (!open) return;
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open, place]);

  // Draws the text with mentions as tokens, and a marker where the open query starts.
  const pieces: ReactNode[] = [];
  let from = 0;
  const cuts = [...mentions.map((m) => ({ ...m, kind: "mention" as const })), ...(open ? [{ start: query!.at, end: query!.at, kind: "marker" as const, id: "", label: "" }] : [])].sort((a, b) => a.start - b.start);
  for (const c of cuts) {
    if (c.start > from) pieces.push(text.slice(from, c.start));
    if (c.kind === "marker") pieces.push(<span key="marker" ref={marker} />);
    else pieces.push(<mark key={`${c.start}-${c.id}`} className="sui-mentioninput-token">{text.slice(c.start, c.end)}</mark>);
    from = Math.max(from, c.end);
  }
  pieces.push(text.slice(from) + "\n");

  const listId = `${id}-list`;
  return (
    <BaseField.Root className="sui-field" invalid={invalid} disabled={disabled}>
      <div className={cx("sui-mentioninput", className)} data-size={size}>
        {label != null && <BaseField.Label className="sui-field-label">{label}</BaseField.Label>}
        <div
          ref={box}
          className="sui-mentioninput-box"
          data-invalid={invalid ? "" : undefined}
          data-disabled={disabled ? "" : undefined}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) e.preventDefault(), area.current?.focus();
          }}
        >
          <div ref={layer} className="sui-mentioninput-layer" aria-hidden="true">
            {pieces}
          </div>
          <BaseField.Control
            render={
              <textarea
                ref={area}
                rows={minRows}
                aria-autocomplete="list"
                aria-haspopup="listbox"
                aria-controls={open ? listId : undefined}
                aria-activedescendant={open ? `${listId}-${activeIndex}` : undefined}
                onKeyDown={onKeyDown}
                onKeyUp={(e) => /^(Arrow|Home|End)/.test(e.key) && !open && look(e.currentTarget)}
                onClick={(e) => look(e.currentTarget)}
                onScroll={(e) => layer.current && (layer.current.scrollTop = e.currentTarget.scrollTop)}
                onBlur={() => setQuery(null)}
              />
            }
            className="sui-mentioninput-control"
            value={text}
            placeholder={placeholder}
            aria-label={ariaLabel}
            onValueChange={(next) => {
              const moved = shift(mentions, text, next);
              update(next, moved);
              setDismissed(null);
              if (area.current) look(area.current, moved);
            }}
          />
          {open &&
            createPortal(
            <div
              ref={popup}
              id={listId}
              role="listbox"
              aria-label="Suggestions"
              className="sui-menu sui-mentioninput-popup"
              data-side={anchor?.above ? "top" : "bottom"}
              style={anchor ? { position: "fixed", left: anchor.left, top: anchor.top } : { position: "fixed", left: 0, top: 0, visibility: "hidden" }}
            >
              {matches.map((s, i) => (
                <div
                  key={s.id}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === activeIndex}
                  aria-label={s.detail ? `${s.label}, ${s.detail}` : undefined}
                  className="sui-menu-item"
                  data-highlighted={i === activeIndex ? "" : undefined}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseMove={() => i !== activeIndex && setActive(i)}
                  onClick={() => insert(s)}
                >
                  <span className="sui-menu-text">{s.label}</span>
                  {s.detail && <span className="sui-mentioninput-handle">{s.detail}</span>}
                </div>
              ))}
            </div>,
              container ?? document.body,
            )}
        </div>
        {hint !== null && <BaseField.Description className="sui-mentioninput-status">{hint === undefined ? `Type ${trigger} to mention someone.` : hint}</BaseField.Description>}
        <span className="sui-mentioninput-status" role="status">
          {said}
        </span>
        {name && <input type="hidden" name={name} value={text} />}
      </div>
      {description != null && <BaseField.Description className="sui-field-description">{description}</BaseField.Description>}
      {error != null && (
        <BaseField.Error className="sui-field-error" match={invalid ? true : undefined}>
          {error}
        </BaseField.Error>
      )}
    </BaseField.Root>
  );
}
