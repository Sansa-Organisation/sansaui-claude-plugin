"use client";

import { Popover as BasePopover } from "@base-ui/react/popover";
import { Tabs } from "@base-ui/react/tabs";
import {
  type ComponentProps,
  type CSSProperties,
  type KeyboardEvent,
  type ReactElement,
  type RefObject,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { cx } from "./lib";
import { EMOJI_CATEGORIES, type EmojiCategory } from "./emojidata";
import { useSansa } from "./provider";

export interface EmojiPickerProps extends Omit<ComponentProps<typeof BasePopover.Root>, "children"> {
  /** The control that opens the picker, usually an icon Button with a label. */
  trigger: ReactElement<Record<string, unknown>>;
  /** Called with the emoji and its name when one is picked. */
  onSelect: (emoji: string, name: string) => void;
  /** Recently used emoji, newest first. Shown as the first category when there are any. */
  recent?: string[];
  /** Emoji per row. */
  columns?: number;
  /** Close after picking. Turn off to pick several in a row. */
  closeOnSelect?: boolean;
  /** Names the search field. */
  searchLabel?: string;
  /** Names the recently used category. */
  recentLabel?: string;
  side?: "top" | "bottom" | "left" | "right" | "inline-start" | "inline-end";
  align?: "start" | "center" | "end";
  className?: string;
}

type Entry = readonly [string, string];

const NAMES = new Map<string, string>(EMOJI_CATEGORIES.flatMap((c) => c.emoji.map(([e, n]) => [e, n] as [string, string])));
const ALL: Entry[] = EMOJI_CATEGORIES.flatMap((c) => c.emoji);

/** Every word of the query must start a word of the name: "thumb up" finds "thumbs up", "heart" finds every heart. */
function search(query: string): Entry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return ALL.filter(([, name]) => {
    const parts = name.toLowerCase().split(/[\s-]+/);
    return words.every((w) => parts.some((p) => p.startsWith(w)));
  });
}

/**
 * Picks an emoji from a built-in table of common ones: a search field, category tabs and a grid you move through with
 * the arrow keys. Every emoji is named for screen readers. Its surface, field and tabs come from the influence.
 */
export function EmojiPicker({
  trigger,
  onSelect,
  recent = [],
  columns = 8,
  closeOnSelect = true,
  searchLabel = "Search emoji",
  recentLabel = "Recently used",
  side = "bottom",
  align = "start",
  className,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  ...props
}: EmojiPickerProps) {
  const { container } = useSansa();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const [innerOpen, setInnerOpen] = useState(defaultOpen);
  const open = openProp ?? innerOpen;
  const [query, setQuery] = useState("");

  const categories = useMemo<EmojiCategory[]>(() => {
    const seen = recent.filter((e, i) => recent.indexOf(e) === i);
    return seen.length ? [{ id: "recent", name: recentLabel, emoji: seen.map((e) => [e, NAMES.get(e) ?? "emoji"] as const) }, ...EMOJI_CATEGORIES] : [...EMOJI_CATEGORIES];
  }, [recent, recentLabel]);
  const [category, setCategory] = useState(categories[0]!.id);
  const shown = categories.find((c) => c.id === category) ?? categories[0]!;
  const results = useMemo(() => search(query), [query]);
  const searching = query.trim() !== "";

  const setOpen = (next: boolean, details?: Parameters<NonNullable<EmojiPickerProps["onOpenChange"]>>[1]) => {
    if (openProp === undefined) setInnerOpen(next);
    if (!next) setQuery("");
    if (details) onOpenChange?.(next, details);
  };

  const pick = (emoji: string, name: string) => {
    onSelect(emoji, name);
    if (closeOnSelect) {
      if (openProp === undefined) setInnerOpen(false);
      setQuery("");
    }
  };

  const enterGrid = () => grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();

  return (
    <BasePopover.Root {...props} open={open} onOpenChange={(next, details) => setOpen(next, details)}>
      <BasePopover.Trigger render={trigger} />
      <BasePopover.Portal container={container}>
        <BasePopover.Positioner className="sui-emojipicker-positioner" side={side} align={align} sideOffset={8} collisionPadding={8}>
          <BasePopover.Popup
            className={cx("sui-emojipicker", className)}
            initialFocus={input}
            aria-label="Emoji"
            style={{ "--_cols": columns } as CSSProperties}
          >
            <input
              ref={input}
              className="sui-emojipicker-search"
              type="search"
              value={query}
              placeholder={`${searchLabel}…`}
              aria-label={searchLabel}
              aria-controls={`${id}-grid`}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  enterGrid();
                } else if (e.key === "Enter" && searching && results[0]) {
                  e.preventDefault();
                  pick(results[0][0], results[0][1]);
                }
              }}
            />
            <Tabs.Root
              value={shown.id}
              onValueChange={(value) => {
                setCategory(value as string);
                setQuery("");
              }}
              style={{ display: "contents" }}
            >
              <Tabs.List className="sui-emojipicker-tabs" aria-label="Categories">
                {categories.map((c) => (
                  <Tabs.Tab key={c.id} value={c.id} className="sui-emojipicker-tab" aria-label={c.name} title={c.name}>
                    <span aria-hidden="true">{c.id === "recent" ? "🕘" : c.emoji[0]![0]}</span>
                  </Tabs.Tab>
                ))}
              </Tabs.List>
              {searching ? (
                <div className="sui-emojipicker-panel">
                  {results.length ? (
                    <EmojiGrid id={`${id}-grid`} key={query} gridRef={grid} label={`Results for ${query}`} items={results} columns={columns} onPick={pick} onExitUp={() => input.current?.focus()} />
                  ) : (
                    <p className="sui-emojipicker-empty">No emoji match “{query}”.</p>
                  )}
                </div>
              ) : (
                <Tabs.Panel value={shown.id} className="sui-emojipicker-panel" tabIndex={-1}>
                  <h3 className="sui-emojipicker-heading" aria-hidden="true">
                    {shown.name}
                  </h3>
                  <EmojiGrid id={`${id}-grid`} key={shown.id} gridRef={grid} label={shown.name} items={shown.emoji} columns={columns} onPick={pick} onExitUp={() => input.current?.focus()} />
                </Tabs.Panel>
              )}
            </Tabs.Root>
            <div className="sui-emojipicker-status" role="status" aria-live="polite">
              {searching ? (results.length === 1 ? "1 emoji found" : `${results.length} emoji found`) : ""}
            </div>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}

interface EmojiGridProps {
  id: string;
  gridRef: RefObject<HTMLDivElement | null>;
  label: string;
  items: readonly Entry[];
  columns: number;
  onPick: (emoji: string, name: string) => void;
  /** Up from the first row leaves the grid, back to the search field. */
  onExitUp: () => void;
}

/** A WAI-ARIA grid with one tab stop: arrow keys move, Home and End go along the row, Ctrl with them to the ends. */
function EmojiGrid({ id, gridRef, label, items, columns, onPick, onExitUp }: EmojiGridProps) {
  const [active, setActive] = useState(0);
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => setActive((a) => Math.min(a, Math.max(0, items.length - 1))), [items.length]);
  const rows = useMemo(() => {
    const out: (readonly [Entry, number])[][] = [];
    items.forEach((item, i) => {
      if (i % columns === 0) out.push([]);
      out[out.length - 1]!.push([item, i]);
    });
    return out;
  }, [items, columns]);

  const move = (to: number) => {
    const next = Math.max(0, Math.min(items.length - 1, to));
    setActive(next);
    const el = cells.current[next];
    el?.focus();
    el?.scrollIntoView({ block: "nearest" });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const col = active % columns;
    const rowStart = active - col;
    switch (e.key) {
      case "ArrowRight":
        move(active + 1);
        break;
      case "ArrowLeft":
        move(active - 1);
        break;
      case "ArrowDown":
        if (active + columns < items.length) move(active + columns);
        else if (rowStart + columns < items.length) move(items.length - 1);
        break;
      case "ArrowUp":
        if (active - columns >= 0) move(active - columns);
        else onExitUp();
        break;
      case "Home":
        move(e.ctrlKey || e.metaKey ? 0 : rowStart);
        break;
      case "End":
        move(e.ctrlKey || e.metaKey ? items.length - 1 : Math.min(items.length - 1, rowStart + columns - 1));
        break;
      case "PageDown":
        move(active + columns * 4);
        break;
      case "PageUp":
        move(active - columns * 4);
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  return (
    <div id={id} ref={gridRef} className="sui-emojipicker-grid" role="grid" aria-label={label} onKeyDown={onKeyDown}>
      {rows.map((row, r) => (
        <div className="sui-emojipicker-row" role="row" key={r}>
          {row.map(([[emoji, name], i]) => (
            <button
              key={`${emoji}-${i}`}
              ref={(el) => {
                cells.current[i] = el;
              }}
              type="button"
              role="gridcell"
              className="sui-emojipicker-cell"
              tabIndex={i === active ? 0 : -1}
              aria-label={name}
              title={name}
              onFocus={() => setActive(i)}
              onClick={() => onPick(emoji, name)}
            >
              {emoji}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
