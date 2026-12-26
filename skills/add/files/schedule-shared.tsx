"use client";

import { Popover as BasePopover } from "@base-ui/react/popover";
import { type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "./button";
import { ChipGroup } from "./chipgroup";
import { DatePicker } from "./datepicker";
import { Field, Input } from "./field";
import { useSansa } from "./provider";
import { dateToDay, DAY_MINUTES, dayOfWall, dayToDate, localZone, minuteOfWall, readTime, toWall, writeDay, writeDays, writeTimes } from "./schedule-dates";
import { type CalendarEvent, type PlacedEvent, placeEvent, writeEvent } from "./schedule-model";
import { Select } from "./select";
import { Switch } from "./switch";
import { TimePicker } from "./timepicker";
import { ChevronLeftIcon as ChevronLeft, ChevronRightIcon as ChevronRight, unturned } from "./icon-set";
import { type PageClock, usePageClock } from "./page-clock";

/* What the month and week calendars and the project timeline share: dragging with a mouse or a finger, popovers
   placed by hand, the events an app passes in, and the form an event is edited in. */

export interface EventCalendarSource {
  /** What an event's `calendar` refers to. */
  id: string;
  /** Its name, shown beside its color. */
  label: string;
  /** Which of the eight data colors its events use. Default: in order. */
  color?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
}

export interface EventsChange {
  /** What was done to the event. */
  type: "add" | "move" | "resize" | "edit" | "delete";
  /** The event as it is now, or as it was when it is deleted. */
  event: CalendarEvent;
  /** The event before the change, except when it is added. */
  before?: CalendarEvent;
}

export const colorVars = (color: number): CSSProperties => ({ ["--_c" as string]: `var(--sui-data-${color})` });
/** The data color of each calendar. An event in no known calendar uses the first. */
export const sourceColors = (sources: EventCalendarSource[]) => {
  const map = new Map(sources.map((s, i) => [s.id, s.color ?? (i % 8) + 1]));
  return (id: string | undefined) => (id === undefined ? 1 : (map.get(id) ?? 1));
};

/* ------------------------------------------------------------ time ----------------------------------------------- */

/** The time on the calendar's clock, in minutes: the one given, or the real one, checked twice a minute. Its zone is the calendar's, or the reader's. */
export function useWallClock(given: string | undefined, timeZone?: string): { now: number; zone: string; mark: PageClock["mark"] } {
  const { now, zone: own, mark } = usePageClock(undefined, 30_000, !given), zone = timeZone ?? own;
  return { now: (given && (readTime(given, zone) ?? readTime(`${given}T09:00`, zone))?.wall) || toWall(now, zone), zone, mark };
}

/** For copies of the calendars from before `useWallClock`, which still import these from here. */
export const useNow = (given: string | undefined, zone: string): number => useWallClock(given, zone).now;
export const useZone = (zone?: string) => useMemo(() => zone ?? localZone(), [zone]);

/* ------------------------------------------------------------ events --------------------------------------------- */

export function useEvents(o: { events?: CalendarEvent[]; defaultEvents?: CalendarEvent[]; onEventsChange?: (events: CalendarEvent[], change: EventsChange) => void; zone: string }) {
  const [own, setOwn] = useState<CalendarEvent[]>(o.defaultEvents ?? []);
  const events = o.events ?? own;
  const placed = useMemo(() => events.flatMap((e) => placeEvent(e, o.zone) ?? []), [events, o.zone]);
  const apply = (change: EventsChange) => {
    const { type, event } = change;
    const next = type === "add" ? [...events, event] : type === "delete" ? events.filter((e) => e.id !== event.id) : events.map((e) => (e.id === event.id ? event : e));
    if (!o.events) setOwn(next);
    o.onEventsChange?.(next, change);
  };
  return { events, placed, apply };
}

/** An id no event has yet. */
export function freshId(events: CalendarEvent[]): string {
  const known = new Set(events.map((e) => e.id));
  for (let n = events.length + 1; ; n++) if (!known.has(`event-${n}`)) return `event-${n}`;
}

/** "Tuesday, December 22, 9:00 – 10:00 AM", or the days of an all-day event. */
export function sayWhen(p: PlacedEvent, locale: string, hour12: boolean): string {
  const day: Intl.DateTimeFormatOptions = { weekday: "long", month: "long", day: "numeric" };
  if (p.allDay) return writeDays(p.first, p.last, locale, day);
  if (p.first !== dayOfWall(p.end)) return `${writeDays(p.first, dayOfWall(p.end), locale, day)}, ${writeTimes(p.start, p.end, locale, hour12)}`;
  return `${writeDay(p.first, locale, day)}, ${writeTimes(p.start, p.end, locale, hour12)}`;
}

/* ------------------------------------------------------------ size and theme values ------------------------------ */

/** Numbers of a contract the layout needs in script, read from the theme when it changes. */
export function useMeasures<K extends string>(el: HTMLElement | null, names: Record<K, [css: string, fallback: number]>): Record<K, number> {
  const { influence, platform } = useSansa();
  const read = useCallback(() => {
    const style = el ? getComputedStyle(el) : null;
    return Object.fromEntries(Object.entries<[string, number]>(names).map(([k, [name, fallback]]) => [k, Number.parseFloat(style?.getPropertyValue(name) ?? "") || (style?.getPropertyValue(name).trim() === "0px" ? 0 : fallback)])) as Record<K, number>;
    // The names are written in the component, so they never change.
    // biome-ignore lint/correctness/useExhaustiveDependencies: see above
  }, [el]);
  const [values, setValues] = useState(read);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the influence and the platform decide the values
  useLayoutEffect(() => setValues(read()), [read, influence, platform]);
  return values;
}

/* ------------------------------------------------------------ dragging ------------------------------------------- */

export interface Point {
  x: number;
  y: number;
}

export interface DragHandlers<T> {
  start: (item: T, at: Point) => void;
  move: (item: T, at: Point) => void;
  drop: (item: T, at: Point) => void;
  cancel: (item: T) => void;
  /** The box that scrolls while the pointer rests at its edges. */
  edges?: () => { el: HTMLElement; left: number; right: number; top: number; bottom: number } | null;
}

const HOLD = 260;

/**
 * Drags that start after a few pixels with a mouse and after a short hold with a finger, so a swipe still scrolls.
 * Escape puts things back. `root` is the element the drags happen in.
 */
export function useDrag<T>(root: HTMLElement | null, handlers: DragHandlers<T>) {
  const latest = useRef(handlers);
  latest.current = handlers;
  const live = useRef<{ item: T; from: Point; at: Point; pointer: number; active: boolean; timer: number; frame: number; end: () => void } | null>(null);
  const recent = useRef(false);

  useEffect(() => {
    if (!root) return;
    // Registered up front: iOS ignores a touchmove listener added after the touch began.
    const hold = (e: TouchEvent) => live.current?.active && e.cancelable && e.preventDefault();
    const menu = (e: Event) => live.current && e.preventDefault();
    root.addEventListener("touchmove", hold, { passive: false });
    root.addEventListener("contextmenu", menu);
    return () => {
      root.removeEventListener("touchmove", hold);
      root.removeEventListener("contextmenu", menu);
      live.current?.end();
    };
  }, [root]);

  const begin = (e: ReactPointerEvent, item: T, now = false) => {
    if (e.button !== 0 || live.current) return;
    const from = { x: e.clientX, y: e.clientY };
    const touch = e.pointerType !== "mouse" && !now;
    const activate = () => {
      const d = live.current;
      if (!d || d.active) return;
      d.active = true;
      latest.current.start(d.item, d.from);
      if (d.at !== d.from) latest.current.move(d.item, d.at);
      d.frame = requestAnimationFrame(scroll);
    };
    // Near an edge the box scrolls under a pointer that stands still.
    const scroll = () => {
      const d = live.current;
      if (!d?.active) return;
      const box = latest.current.edges?.();
      if (box) {
        const pull = (v: number, lo: number, hi: number) => (hi - lo < 120 ? 0 : v < lo + 32 ? -Math.min(14, (lo + 32 - v) / 3) : v > hi - 32 ? Math.min(14, (v - hi + 32) / 3) : 0);
        // An edge only pulls once the pointer has moved toward it: what is picked up beside one should stay put.
        const toward = (v: number, moved: number) => (v * moved > 0 && Math.abs(moved) > 8 ? v : 0);
        const x = toward(pull(d.at.x, box.left, box.right), d.at.x - d.from.x), y = toward(pull(d.at.y, box.top, box.bottom), d.at.y - d.from.y);
        if (x || y) {
          const { scrollLeft, scrollTop } = box.el;
          box.el.scrollLeft += x;
          box.el.scrollTop += y;
          if (box.el.scrollLeft !== scrollLeft || box.el.scrollTop !== scrollTop) latest.current.move(d.item, d.at);
        }
      }
      d.frame = requestAnimationFrame(scroll);
    };
    const move = (ev: PointerEvent) => {
      const d = live.current;
      if (!d || ev.pointerId !== d.pointer) return;
      d.at = { x: ev.clientX, y: ev.clientY };
      if (d.active) return latest.current.move(d.item, d.at);
      const far = Math.hypot(d.at.x - from.x, d.at.y - from.y);
      if (touch ? far > 8 : far < 4) return touch ? end() : undefined;
      if (!touch) activate();
    };
    const finish = (ev: PointerEvent) => {
      const d = live.current;
      if (!d || ev.pointerId !== d.pointer) return;
      const { active } = d;
      end();
      if (!active) return;
      recent.current = true;
      setTimeout(() => (recent.current = false), 60);
      if (ev.type === "pointercancel") latest.current.cancel(d.item);
      else latest.current.drop(d.item, { x: ev.clientX, y: ev.clientY });
    };
    const key = (ev: KeyboardEvent) => {
      const d = live.current;
      if (ev.key !== "Escape" || !d?.active) return;
      ev.preventDefault();
      ev.stopPropagation();
      end();
      latest.current.cancel(d.item);
    };
    const end = () => {
      clearTimeout(live.current?.timer);
      cancelAnimationFrame(live.current?.frame ?? 0);
      live.current = null;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      window.removeEventListener("keydown", key, true);
    };
    live.current = { item, from, at: from, pointer: e.pointerId, active: false, timer: touch ? window.setTimeout(activate, HOLD) : 0, frame: 0, end };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    window.addEventListener("keydown", key, true);
  };

  return {
    begin,
    /** True for the click that follows a drag, which is not a press on what was dragged. */
    justDragged: () => recent.current,
  };
}

/* ------------------------------------------------------------ popovers ------------------------------------------- */

export type Anchor = () => Element | null;

/** A popover next to something that isn't its trigger: a day, an event, a bar. */
export function AnchoredPopup({ anchor, title, description, onClose, focus, returnTo, side = "bottom", width = 340, hidden, children }: { anchor: Anchor; title: ReactNode; description?: ReactNode; onClose: () => void; /** What takes focus when it opens. */ focus?: RefObject<HTMLElement | null>; /** What takes it back. */ returnTo: () => HTMLElement | null; side?: "bottom" | "inline-end"; width?: number; /** Out of the way while something is dragged out of it. */ hidden?: boolean; children: ReactNode }) {
  const { container } = useSansa();
  // It is taken away the moment it closes, so focus goes back by hand, unless a press outside put it somewhere.
  const back = useRef(returnTo);
  back.current = returnTo;
  useEffect(
    () => () => {
      requestAnimationFrame(() => (!document.activeElement || document.activeElement === document.body) && back.current()?.focus());
    },
    [],
  );
  return (
    <BasePopover.Root open onOpenChange={(open) => !open && onClose()}>
      <BasePopover.Portal container={container}>
        <BasePopover.Positioner className="sui-popover-positioner" anchor={anchor} side={side} align="start" sideOffset={6} collisionPadding={8}>
          <BasePopover.Popup className="sui-popover" initialFocus={focus ?? true} finalFocus={false} style={{ width: `min(${width}px, var(--available-width, 100vw))`, gap: 10, ...(hidden ? { visibility: "hidden" } : {}) }}>
            <BasePopover.Title className="sui-popover-title">{title}</BasePopover.Title>
            {description != null && <BasePopover.Description className="sui-popover-description">{description}</BasePopover.Description>}
            {children}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}

/* ------------------------------------------------------------ calendar toggles ----------------------------------- */

export function SourceToggles({ sources, shown, onChange }: { sources: EventCalendarSource[]; shown: string[]; onChange: (ids: string[]) => void }) {
  const color = sourceColors(sources);
  if (sources.length < 2) return null;
  return (
    <ChipGroup
      aria-label="Calendars shown"
      value={shown}
      onValueChange={onChange}
      items={sources.map((s) => ({
        value: s.id,
        label: (
          <span style={{ display: "inline-flex", alignItems: "center" }}>
            <span className="sui-eventcalendar-swatch" data-selected={shown.includes(s.id) ? "" : undefined} style={colorVars(color(s.id))} aria-hidden="true" />
            {s.label}
          </span>
        ),
      }))}
    />
  );
}

export function useShownSources(sources: EventCalendarSource[], given: string[] | undefined, onChange: ((ids: string[]) => void) | undefined) {
  // Kept as the ones turned off, so a calendar added later starts out shown.
  const [off, setOff] = useState<string[]>([]);
  const shown = given ?? sources.filter((s) => !off.includes(s.id)).map((s) => s.id);
  const set = (ids: string[]) => {
    if (!given) setOff(sources.filter((s) => !ids.includes(s.id)).map((s) => s.id));
    onChange?.(ids);
  };
  const known = new Set(sources.map((s) => s.id));
  return { shown, set, isShown: (e: CalendarEvent) => e.calendar === undefined || !known.has(e.calendar) || shown.includes(e.calendar) };
}

/* ------------------------------------------------------------ the event form ------------------------------------- */

export interface EventEditing {
  event: CalendarEvent;
  isNew: boolean;
}

export function EventPopup({
  editing,
  sources,
  anchor,
  returnTo,
  side,
  zone,
  locale,
  hour12,
  weekStart,
  readOnly,
  onDraft,
  onSave,
  onDelete,
  onClose,
}: {
  editing: EventEditing;
  sources: EventCalendarSource[];
  anchor: Anchor;
  returnTo: () => HTMLElement | null;
  side?: "bottom" | "inline-end";
  zone: string;
  locale: string;
  hour12: boolean;
  weekStart: number;
  readOnly: boolean;
  /** Every change, so the calendar shows the event as it will be. */
  onDraft: (event: CalendarEvent) => void;
  onSave: (event: CalendarEvent) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const { event, isNew } = editing;
  const title = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(() => placeEvent(event, zone)!);
  const was = useRef(draft).current;
  const [problem, setProblem] = useState("");
  const source = sources.find((s) => s.id === draft.event.calendar);

  const change = (next: PlacedEvent) => {
    setDraft(next);
    setProblem("");
    if (next.end >= next.start) onDraft(writeEvent(next, next.start, next.end, zone));
  };
  const rename = (part: Partial<CalendarEvent>) => change({ ...draft, event: { ...draft.event, ...part } });
  const times = (start: number, end: number, allDay = draft.allDay) => change({ ...draft, allDay, start, end, first: dayOfWall(start), last: Math.max(dayOfWall(start), dayOfWall(end - 1)) });
  /** Moving the start keeps the length. */
  const startAt = (start: number) => times(start, start + (draft.end - draft.start));
  const lastDay = draft.allDay ? draft.last : dayOfWall(draft.end);

  if (readOnly || event.locked) {
    return (
      <AnchoredPopup anchor={anchor} title={event.title} onClose={onClose} returnTo={returnTo} side={side} width={300}>
        <div className="sui-eventcalendar-form" style={{ gap: 4 }}>
          <span>{sayWhen(draft, locale, hour12)}</span>
          {event.location && <span className="sui-eventcalendar-note">{event.location}</span>}
          {source && <span className="sui-eventcalendar-note">{source.label}</span>}
          {event.locked && !readOnly && <span className="sui-eventcalendar-note">This event can't be changed here.</span>}
        </div>
      </AnchoredPopup>
    );
  }

  const save = () => {
    if (!draft.allDay && draft.end <= draft.start) return setProblem("The end has to be after the start.");
    if (draft.allDay && draft.end <= draft.start) return setProblem("The last day can't be before the first.");
    onSave({ ...writeEvent(draft, draft.start, draft.end, zone), title: draft.event.title.trim() || "Untitled event" });
  };
  const clock = (wall: number, label: string, set: (wall: number) => void) => (
    <TimePicker aria-label={label} size="sm" locale={locale} hourCycle={hour12 ? 12 : 24} minuteStep={5} value={{ hour: Math.floor(minuteOfWall(wall) / 60), minute: minuteOfWall(wall) % 60 }} onValueChange={(t) => t && set(dayOfWall(wall) * DAY_MINUTES + t.hour * 60 + t.minute)} />
  );
  const date = (day: number, label: string, set: (day: number) => void) => (
    <DatePicker aria-label={label} size="sm" locale={locale} weekStart={weekStart} value={dayToDate(day)} onValueChange={(d) => d && set(dateToDay(d))} />
  );
  const row = (label: string, day: number, wall: number, setDay: (day: number) => void, setWall: (wall: number) => void) => (
    <div role="group" aria-label={label}>
      <span className="sui-field-label" aria-hidden="true" style={{ display: "block", marginBottom: 4 }}>
        {label}
      </span>
      <div className="sui-eventcalendar-form-row" style={draft.allDay ? { gridTemplateColumns: "minmax(0, 1fr)" } : undefined}>
        {date(day, `${label}, date`, setDay)}
        {!draft.allDay && clock(wall, `${label}, time`, setWall)}
      </div>
    </div>
  );

  return (
    <AnchoredPopup anchor={anchor} title={isNew ? "New event" : "Edit event"} onClose={onClose} focus={title} returnTo={returnTo} side={side}>
      <form
        className="sui-eventcalendar-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Field label="Title">
          <Input ref={title} size="sm" placeholder="Untitled event" value={draft.event.title} onValueChange={(v) => rename({ title: v })} autoComplete="off" />
        </Field>
        <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <span>All day</span>
          <Switch
            checked={draft.allDay}
            onCheckedChange={(on) => {
              if (on) times(draft.first * DAY_MINUTES, (draft.last + 1) * DAY_MINUTES, true);
              // Back to a time: the one it had, or nine to ten.
              else {
                const at = was.allDay ? 540 : minuteOfWall(was.start), length = was.allDay ? 60 : was.end - was.start;
                times(draft.first * DAY_MINUTES + at, draft.first * DAY_MINUTES + at + length, false);
              }
            }}
          />
        </label>
        {row("Starts", draft.first, draft.start, (d) => startAt(draft.start + (d - draft.first) * DAY_MINUTES), startAt)}
        {row(
          draft.allDay ? "Last day" : "Ends",
          lastDay,
          draft.end,
          (d) => times(draft.start, draft.end + (d - lastDay) * DAY_MINUTES),
          (w) => times(draft.start, w),
        )}
        {problem && (
          <p role="alert" className="sui-field-error" style={{ margin: 0 }}>
            {problem}
          </p>
        )}
        {sources.length > 0 && (
          <Field label="Calendar">
            <Select size="sm" items={sources.map((s) => ({ value: s.id, label: s.label }))} value={draft.event.calendar ?? null} placeholder="None" onValueChange={(v) => rename({ calendar: v ?? undefined })} />
          </Field>
        )}
        <div className="sui-eventcalendar-form-end">
          {isNew ? (
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={onDelete}>
              Delete
            </Button>
          )}
          <Button size="sm" type="submit">
            {isNew ? "Add event" : "Save"}
          </Button>
        </div>
      </form>
    </AnchoredPopup>
  );
}

/** Icons for copies of components from before icon-set.tsx, which still import them from here. New code imports from icon-set.tsx. */
// Drawn the same way in right-to-left pages, as they were: those components turn them where it is needed.
export const BackIcon = /* @__PURE__ */ unturned(ChevronLeft);
export const ForwardIcon = /* @__PURE__ */ unturned(ChevronRight);
