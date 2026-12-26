"use client";

import { behaviorDefaults } from "./behavior";
import { type CSSProperties, type KeyboardEvent, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cx } from "./lib";
import {
  addDays,
  addMonths,
  clampDay,
  compareDays,
  type DateRange,
  monthInRange,
  monthNames,
  monthWeeks,
  sameDay,
  sameMonth,
  startOfDay,
  startOfMonth,
  weekdayNames,
  weekStartFor,
  yearInRange,
  yearPage,
} from "./dates";
import { readNumber } from "./motion";
import { inlineStep } from "./direction";
import { useDir, useLocale, useSansa } from "./provider";
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from "./icon-set";
import { dayIn, useNewDay, usePageClock } from "./page-clock";
import { dayToDate, parseDay } from "./schedule-dates";

const srOnly: CSSProperties = { position: "absolute", width: 1, height: 1, margin: -1, padding: 0, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap", border: 0 };

const Caret = ({ open }: { open: boolean }) => (
  <ChevronDownIcon className="sui-calendar-caret" data-expanded={open ? "" : undefined} size={12} />
);

type View = "days" | "months" | "years";

interface CalendarCommon {
  /** The first month shown (controlled). */
  month?: Date;
  defaultMonth?: Date;
  onMonthChange?: (month: Date) => void;
  /** Months side by side. Default 1. */
  months?: number;
  min?: Date | null;
  max?: Date | null;
  isDateDisabled?: (date: Date) => boolean;
  /** BCP 47 locale; the week start, names and digits follow it. Default: the page's. */
  locale?: string;
  /** 0 (Sunday) to 6; overrides the locale. */
  weekStart?: number;
  /** Today, for tests and demos. Default: the current day. */
  today?: Date;
  "aria-label"?: string;
  className?: string;
}

export interface CalendarSingleProps extends CalendarCommon {
  mode?: "single";
  value?: Date | null;
  defaultValue?: Date | null;
  onValueChange?: (value: Date | null) => void;
}

export interface CalendarRangeProps extends CalendarCommon {
  mode: "range";
  value?: DateRange;
  defaultValue?: DateRange;
  onValueChange?: (value: DateRange) => void;
}

export type CalendarProps = CalendarSingleProps | CalendarRangeProps;

const emptyRange: DateRange = { start: null, end: null };
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * A month grid on the WAI-ARIA date grid pattern. One day is in the tab order; arrow keys move by a day or a week,
 * Page Up and Page Down by a month (Shift: a year), Home and End to the ends of the week, Enter and Space choose.
 * In range mode the first choice starts the range and the second ends it.
 */
export function Calendar(props: CalendarProps) {
  const { month: monthProp, defaultMonth, onMonthChange, months: count = 1, min, max, isDateDisabled, locale: ownLocale, weekStart: weekStartProp, today: todayProp, className } = props;
  const locale = useLocale(ownLocale);
  const range = props.mode === "range";
  const { now, zone, mark } = usePageClock(undefined, 60_000), day = dayIn(now, zone);
  const today = useMemo(() => (todayProp ? startOfDay(todayProp) : dayToDate(parseDay(day)!)), [todayProp, day]);

  const [ownValue, setOwnValue] = useState<Date | DateRange | null>(() => props.defaultValue ?? (range ? emptyRange : null));
  const value = props.value !== undefined ? props.value : ownValue;
  const single = range ? null : (value as Date | null);
  const span = range ? ((value as DateRange | null) ?? emptyRange) : emptyRange;
  const setValue = (next: Date | DateRange | null) => {
    if (props.value === undefined) setOwnValue(next);
    (props.onValueChange as ((v: Date | DateRange | null) => void) | undefined)?.(next);
  };

  const anchor = range ? span.start : single;
  const [focus, setFocus] = useState<Date>(() => clampDay(startOfDay(anchor ?? defaultMonth ?? monthProp ?? today), min, max));
  const [ownMonth, setOwnMonth] = useState<Date>(() => startOfMonth(defaultMonth ?? monthProp ?? focus));
  const month = startOfMonth(monthProp ?? ownMonth);
  useNewDay(day, (before) => {
    if (todayProp) return;
    const was = dayToDate(parseDay(before)!);
    setFocus((d) => (sameDay(d, was) && !anchor ? clampDay(today, min, max) : d));
    if (!anchor && !defaultMonth) setOwnMonth((m) => (sameMonth(m, was) ? startOfMonth(clampDay(today, min, max)) : m));
  });
  const setMonth = (m: Date) => {
    const next = startOfMonth(m);
    if (monthProp === undefined) setOwnMonth(next);
    onMonthChange?.(next);
  };

  // Keep the focused day on screen as the shown months change from outside.
  const last = addMonths(month, count - 1);
  const shownFocus = compareDays(focus, month) < 0 || compareDays(focus, addMonths(last, 1)) >= 0 ? clampDay(new Date(month.getFullYear(), month.getMonth(), Math.min(focus.getDate(), 28)), min, max) : focus;

  const weekStart = weekStartProp ?? weekStartFor(locale);
  const names = useMemo(() => weekdayNames(locale, weekStart), [locale, weekStart]);
  const fmt = useMemo(
    () => ({
      title: new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }),
      day: new Intl.DateTimeFormat(locale, { day: "numeric" }),
      label: new Intl.DateTimeFormat(locale, { weekday: "long", year: "numeric", month: "long", day: "numeric" }),
    }),
    [locale],
  );

  const disabled = (d: Date) => (min != null && compareDays(d, min) < 0) || (max != null && compareDays(d, max) > 0) || (isDateDisabled?.(d) ?? false);

  // Range preview: while only the start is set, the band follows the pointer, or focus when it is in the grid.
  const [hover, setHover] = useState<Date | null>(null);
  const [focusInside, setFocusInside] = useState(false);
  const previewEnd = range && span.start && !span.end ? (hover ?? (focusInside ? shownFocus : null)) : null;
  const [bandFrom, bandTo] = (() => {
    const a = span.start;
    const b = span.end ?? previewEnd;
    if (!a || !b) return [null, null];
    return compareDays(a, b) <= 0 ? [a, b] : [b, a];
  })();

  const choose = (d: Date) => {
    if (disabled(d)) return;
    setFocus(d);
    if (!range) return setValue(d);
    if (!span.start || span.end) return setValue({ start: d, end: null });
    setValue(compareDays(d, span.start) < 0 ? { start: d, end: span.start } : { start: span.start, end: d });
    setHover(null);
  };

  // Moves focus to a day, bringing its month into view, and focuses its button once it renders.
  const grid = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef(false);
  const moveTo = (d: Date) => {
    const next = clampDay(d, min, max);
    setFocus(next);
    if (compareDays(next, month) < 0) setMonth(next);
    else if (compareDays(next, addMonths(last, 1)) >= 0) setMonth(addMonths(startOfMonth(next), -(count - 1)));
    pendingFocus.current = true;
  };
  useEffect(() => {
    if (!pendingFocus.current) return;
    pendingFocus.current = false;
    grid.current?.querySelector<HTMLElement>(`[data-date="${iso(shownFocus)}"]`)?.focus();
  });

  // The reading direction from SansaUI: arrow keys and the month arrows follow it, and follow a change to it.
  const rtl = useDir() === "rtl";
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const f = shownFocus;
    const dow = (f.getDay() - weekStart + 7) % 7;
    const moves: Record<string, () => Date> = {
      ArrowLeft: () => addDays(f, inlineStep("ArrowLeft", rtl)),
      ArrowRight: () => addDays(f, inlineStep("ArrowRight", rtl)),
      ArrowUp: () => addDays(f, -7),
      ArrowDown: () => addDays(f, 7),
      Home: () => addDays(f, -dow),
      End: () => addDays(f, 6 - dow),
      PageUp: () => addMonths(f, e.shiftKey ? -12 : -1),
      PageDown: () => addMonths(f, e.shiftKey ? 12 : 1),
    };
    const move = moves[e.key];
    if (!move || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    moveTo(move());
  };

  const canPrev = !min || compareDays(addDays(month, -1), min) >= 0;
  const canNext = !max || compareDays(addMonths(last, 1), max) <= 0;
  const step = (n: number) => {
    setMonth(addMonths(month, n));
    setFocus(clampDay(addMonths(shownFocus, n), min, max));
  };

  const baseId = useId();
  const renderPicker = () => {
    const months = view === "months";
    const y = pick.getFullYear();
    const list = !months && flow === "years";
    const shownMonth = addMonths(month, pickColumn);
    const title = months ? yearText(y) : list ? monthFmt.format(shownMonth) : `${yearText(page.inside.from)} – ${yearText(page.inside.to)}`;
    const prev = months ? { label: "Previous year", ok: yearInRange(y - 1, min, max), go: -12 } : { label: "Previous years", ok: yearInRange(page.years[0]! - 1, min, max), go: -12 };
    const next = months ? { label: "Next year", ok: yearInRange(y + 1, min, max), go: 12 } : { label: "Next years", ok: yearInRange(page.years[11]! + 1, min, max), go: 12 };
    const turn = (by: number) => (months ? setPick(addMonths(pick, by)) : setPick(new Date(y + by, pick.getMonth(), 1)));
    const items = months
      ? monthList.map((n, i) => {
          const d = new Date(y, i, 1);
          return { key: `m${i}`, text: n.short, label: monthFmt.format(d), selected: sameMonth(d, shownMonth), current: sameMonth(d, today0), off: !monthInRange(d, min, max), outside: false, focus: i === pick.getMonth(), choose: () => chooseMonth(d) };
        })
      : pickYears.map((yy) => ({
          key: `y${yy}`,
          text: yearText(yy),
          label: yearText(yy),
          selected: yy === shownMonth.getFullYear(),
          current: yy === today.getFullYear(),
          off: !yearInRange(yy, min, max),
          outside: !list && page.outside(yy),
          focus: yy === y,
          choose: () => chooseYear(yy),
        }));
    const rows = Array.from({ length: Math.ceil(items.length / columns) }, (_, i) => items.slice(i * columns, i * columns + columns));
    const titleId = `${baseId}-picker-title`;
    return (
      <div className="sui-calendar-month">
        <div className="sui-calendar-header">
          <button type="button" className="sui-calendar-nav" aria-label={prev.label} disabled={!prev.ok} data-placeholder={list ? "" : undefined} tabIndex={list ? -1 : undefined} aria-hidden={list || undefined} onClick={() => turn(prev.go)}>
            <ChevronLeftIcon />
          </button>
          <div className="sui-calendar-title" aria-live="polite">
            {months && flow === "months" ? (
              <button type="button" className="sui-calendar-title-button" aria-label={`${title}, choose year`} onClick={() => { setView("years"); pendingPick.current = "item"; }}>
                <span id={titleId}>{title}</span>
              </button>
            ) : list ? (
              <button type="button" className="sui-calendar-title-button" aria-label={`${title}, choose year`} aria-expanded={true} onClick={back}>
                <span id={titleId}>{title}</span>
                <Caret open />
              </button>
            ) : (
              <span id={titleId}>{title}</span>
            )}
          </div>
          <button type="button" className="sui-calendar-nav" aria-label={next.label} disabled={!next.ok} data-placeholder={list ? "" : undefined} tabIndex={list ? -1 : undefined} aria-hidden={list || undefined} onClick={() => turn(next.go)}>
            <ChevronRightIcon />
          </button>
        </div>
        <div className="sui-calendar-picker" role="grid" aria-label={months ? `Months of ${yearText(y)}` : "Years"} aria-describedby={titleId} onKeyDown={onPickerKeyDown}>
          {rows.map((row) => (
            <div key={row[0]!.key} role="row" style={{ display: "contents" }}>
              {row.map((it) => (
                <div key={it.key} role="gridcell" aria-selected={it.selected} style={{ display: "contents" }}>
                  <button
                    type="button"
                    className="sui-calendar-picker-item"
                    tabIndex={it.focus ? 0 : -1}
                    aria-label={it.label}
                    aria-current={it.current ? "date" : undefined}
                    aria-disabled={it.off || undefined}
                    data-selected={it.selected ? "" : undefined}
                    data-active={it.current ? "" : undefined}
                    data-placeholder={it.outside ? "" : undefined}
                    data-disabled={it.off ? "" : undefined}
                    onClick={it.choose}
                  >
                    {it.text}
                  </button>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  };
  // In right-to-left text the earlier month is on the right, so the arrows swap.
  const shown = Array.from({ length: count }, (_, i) => addMonths(month, i));

  // The month and year pickers. "months": the title opens a month grid whose year opens a year grid; "years": the
  // title opens a scrolling year list that returns to the days (behavior.calendarPicker).
  const { behavior } = useSansa();
  const flow = behavior.calendarPicker ?? behaviorDefaults.calendarPicker;
  const yearLayout = behavior.calendarYearPage ?? behaviorDefaults.calendarYearPage;
  const [view, setView] = useState<View>("days");
  // The month column that opened the picker, and the month (first day) or year the picker has focus on.
  const [pickColumn, setPickColumn] = useState(0);
  const [pick, setPick] = useState<Date>(month);
  const [columns, setColumns] = useState(3);
  const pendingPick = useRef<"item" | "title" | null>(null);
  const monthList = useMemo(() => monthNames(locale), [locale]);
  const yearFmt = useMemo(() => new Intl.DateTimeFormat(locale, { year: "numeric" }), [locale]);
  const monthFmt = useMemo(() => new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }), [locale]);
  const yearText = (y: number) => yearFmt.format(new Date(y, 0, 1));
  const today0 = startOfMonth(today);
  // Material's list runs over Compose's default 1900-2100, or the allowed range.
  const listFrom = min ? min.getFullYear() : Math.min(1900, today.getFullYear());
  const listTo = max ? max.getFullYear() : Math.max(2100, today.getFullYear());
  const page = yearPage(pick.getFullYear(), yearLayout);
  const pickYears = flow === "years" ? Array.from({ length: listTo - listFrom + 1 }, (_, i) => listFrom + i) : page.years;

  const openPicker = (column: number) => {
    setPickColumn(column);
    setPick(startOfMonth(addMonths(month, column)));
    setView(flow === "years" ? "years" : "months");
    pendingPick.current = "item";
  };
  const closePicker = () => {
    setView("days");
    pendingFocus.current = true;
  };
  const chooseMonth = (m: Date) => {
    if (!monthInRange(m, min, max)) return;
    setMonth(addMonths(m, -pickColumn));
    const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    setFocus(clampDay(new Date(m.getFullYear(), m.getMonth(), Math.min(shownFocus.getDate(), days)), min, max));
    closePicker();
  };
  const chooseYear = (y: number) => {
    if (!yearInRange(y, min, max)) return;
    const m = new Date(y, pick.getMonth(), 1);
    if (flow === "years") {
      // Keep the month, moved into the allowed range if the year cuts it off.
      const inRange = monthInRange(m, min, max) ? m : startOfMonth(clampDay(m, min, max));
      return chooseMonth(inRange);
    }
    setPick(m);
    setView("months");
    pendingPick.current = "item";
  };
  const back = () => {
    if (view === "years" && flow === "months") {
      setView("months");
      pendingPick.current = "title";
    } else {
      setView("days");
      pendingPick.current = "title";
    }
  };

  // Focus follows the picker: the focused item after it opens or moves, the title after going back.
  useLayoutEffect(() => {
    const root = grid.current;
    if (!root) return;
    if (view !== "days") setColumns(Math.round(readNumber(root, "--sui-calendar-picker-columns", 3)));
    const want = pendingPick.current;
    if (!want) return;
    pendingPick.current = null;
    if (want === "title") return root.querySelector<HTMLElement>(".sui-calendar-title-button")?.focus();
    const item = root.querySelector<HTMLElement>(".sui-calendar-picker [tabindex='0']");
    if (!item) return;
    item.focus({ preventScroll: true });
    // Bring it into the list's view without scrolling the page.
    const list = item.closest<HTMLElement>(".sui-calendar-picker");
    if (list && list.scrollHeight > list.clientHeight) {
      const top = item.offsetTop - list.offsetTop;
      if (top < list.scrollTop || top + item.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top - (list.clientHeight - item.offsetHeight) / 2;
    }
  });

  const onPickerKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Escape") {
      // Back a step, and keep a popup around the calendar open.
      e.preventDefault();
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
      return back();
    }
    const months = view === "months";
    const index = months ? pick.getMonth() : pickYears.indexOf(pick.getFullYear());
    const col = index % columns;
    const moves: Record<string, number> = {
      ArrowLeft: inlineStep("ArrowLeft", rtl),
      ArrowRight: inlineStep("ArrowRight", rtl),
      ArrowUp: -columns,
      ArrowDown: columns,
      Home: -col,
      End: columns - 1 - col,
      PageUp: -12,
      PageDown: 12,
    };
    const by = moves[e.key];
    if (by === undefined) return;
    e.preventDefault();
    // Keys stop at the allowed range, as they do in the day grid.
    if (months) setPick(startOfMonth(clampDay(addMonths(pick, by), min && startOfMonth(min), max)));
    else {
      const lo = Math.max(flow === "years" ? listFrom : 1, min?.getFullYear() ?? 1);
      const hi = Math.min(flow === "years" ? listTo : 9999, max?.getFullYear() ?? 9999);
      setPick(new Date(Math.min(hi, Math.max(lo, pick.getFullYear() + by)), pick.getMonth(), 1));
    }
    pendingPick.current = "item";
  };

  const pickerOpen = view !== "days";

  return (
    <div
      {...mark}
      ref={grid}
      className={cx("sui-calendar", className)}
      role="group"
      aria-label={props["aria-label"]}
      onFocus={() => setFocusInside(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setFocusInside(false)}
    >
      <div className="sui-calendar-months">
        {pickerOpen && renderPicker()}
        {!pickerOpen && shown.map((m, mi) => {
          const titleId = `${baseId}-title-${mi}`;
          const first = mi === 0;
          const lastMonth = mi === count - 1;
          return (
            <div key={iso(m)} className="sui-calendar-month">
              <div className="sui-calendar-header">
                <button type="button" className="sui-calendar-nav" aria-label="Previous month" disabled={!canPrev} data-placeholder={first ? undefined : ""} tabIndex={first ? undefined : -1} aria-hidden={first ? undefined : true} onClick={() => step(-1)}>
                  <ChevronLeftIcon />
                </button>
                <div className="sui-calendar-title" aria-live="polite">
                  <button type="button" className="sui-calendar-title-button" aria-label={`${fmt.title.format(m)}, ${flow === "years" ? "choose year" : "choose month"}`} aria-expanded={flow === "years" ? false : undefined} onClick={() => openPicker(mi)}>
                    <span id={titleId}>{fmt.title.format(m)}</span>
                    <Caret open={false} />
                  </button>
                </div>
                <button type="button" className="sui-calendar-nav" aria-label="Next month" disabled={!canNext} data-placeholder={lastMonth ? undefined : ""} tabIndex={lastMonth ? undefined : -1} aria-hidden={lastMonth ? undefined : true} onClick={() => step(1)}>
                  <ChevronRightIcon />
                </button>
              </div>
              <div className="sui-calendar-grid" role="grid" aria-labelledby={titleId} onKeyDown={onKeyDown}>
                <div className="sui-calendar-row" role="row">
                  {names.map((n) => (
                    <div key={n.long} className="sui-calendar-weekday" role="columnheader">
                      <span style={srOnly}>{n.long}</span>
                      <span className="sui-calendar-weekday-short" aria-hidden="true">{n.short}</span>
                      <span className="sui-calendar-weekday-narrow" aria-hidden="true">{n.narrow}</span>
                    </div>
                  ))}
                </div>
                {monthWeeks(m, weekStart).map((week) => (
                  <div key={iso(week[0]!)} className="sui-calendar-row" role="row">
                    {week.map((d) => {
                      const outside = !sameMonth(d, m);
                      // With several months, the neighbors' days belong to the next grid; leave their cells empty.
                      if (outside && count > 1) return <div key={iso(d)} className="sui-calendar-cell" role="gridcell" />;
                      const isOff = disabled(d);
                      const isEnd = range ? sameDay(d, span.start) || sameDay(d, span.end) : sameDay(d, single);
                      const inBand = !outside && !!bandFrom && !!bandTo && !sameDay(bandFrom, bandTo) && compareDays(d, bandFrom) >= 0 && compareDays(d, bandTo) <= 0;
                      const isStart = inBand && sameDay(d, bandFrom);
                      const isLast = inBand && sameDay(d, bandTo);
                      const tabbable = sameDay(d, shownFocus) && !outside;
                      const cellStyle = inBand ? ({ "--_s": isStart ? 1 : 0, "--_e": isLast ? 1 : 0 } as CSSProperties) : undefined;
                      return (
                        <div key={iso(d)} className="sui-calendar-cell" role="gridcell" aria-selected={isEnd || (inBand && !!span.end)} data-highlighted={inBand ? "" : undefined} style={cellStyle}>
                          <button
                            type="button"
                            className="sui-calendar-day"
                            data-date={iso(d)}
                            tabIndex={tabbable ? 0 : -1}
                            aria-label={fmt.label.format(d)}
                            aria-current={sameDay(d, today) ? "date" : undefined}
                            aria-disabled={isOff || undefined}
                            data-active={sameDay(d, today) ? "" : undefined}
                            data-selected={isEnd ? "" : undefined}
                            data-highlighted={inBand && !isEnd ? "" : undefined}
                            data-placeholder={outside ? "" : undefined}
                            data-disabled={isOff ? "" : undefined}
                            onClick={() => {
                              choose(d);
                              if (outside) moveTo(d);
                            }}
                            onPointerEnter={() => range && setHover(d)}
                            onPointerLeave={() => range && setHover(null)}
                            onFocus={() => !sameDay(d, focus) && setFocus(d)}
                          >
                            {fmt.day.format(d)}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

