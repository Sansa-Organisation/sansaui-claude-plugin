"use client";

import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { cx } from "./lib";
import { type TimeValue, timeFormatInfo, uses12Hour } from "./dates";
import { useLocale } from "./provider";

export interface TimePickerProps {
  value?: TimeValue | null;
  defaultValue?: TimeValue | null;
  onValueChange?: (value: TimeValue | null) => void;
  /** BCP 47 locale: the clock (12 or 24 hours), the order of the parts and the AM/PM names. */
  locale?: string;
  /** Overrides the locale's clock. */
  hourCycle?: 12 | 24;
  /** How far the arrow keys move the minutes. Default 1. */
  minuteStep?: number;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  invalid?: boolean;
  /** Submits the time as HH:MM. */
  name?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  className?: string;
}

type Part = "hour" | "minute" | "dayPeriod";
interface Draft {
  hour: number | null; // 0-23
  minute: number | null;
  period: 0 | 1 | null; // 0 AM, 1 PM, on a 12-hour clock
}

const fromValue = (v: TimeValue | null | undefined): Draft => (v ? { hour: v.hour, minute: v.minute, period: v.hour >= 12 ? 1 : 0 } : { hour: null, minute: null, period: null });
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * A time of day as parts you can step and type: hour and minute, and AM/PM where the locale uses a 12-hour clock.
 * Each part is a spin button in the tab order; the value is set once every part is filled.
 */
export function TimePicker({ value: valueProp, defaultValue = null, onValueChange, locale: ownLocale, hourCycle, minuteStep = 1, size = "md", disabled, invalid, name, className, ...aria }: TimePickerProps) {
  const locale = useLocale(ownLocale);
  const h12 = hourCycle ? hourCycle === 12 : uses12Hour(locale);
  const info = useMemo(() => timeFormatInfo(locale, h12), [locale, h12]);
  const digits = useMemo(() => new Intl.NumberFormat(locale, { useGrouping: false }), [locale]);
  // The locale's own digits, so typing ٣ works where the field shows ٣.
  const localDigits = useMemo(() => Array.from({ length: 10 }, (_, i) => digits.format(i)), [digits]);
  const digitOf = (k: string) => (/^[0-9]$/.test(k) ? Number(k) : localDigits.indexOf(k) >= 0 ? localDigits.indexOf(k) : null);
  const twoDigits = useMemo(() => new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false }), [locale]);

  const [draft, setDraft] = useState<Draft>(() => fromValue(valueProp !== undefined ? valueProp : defaultValue));

  // The value last reported, so a change is reported once.
  const reported = useRef<number | null>(draft.hour != null && draft.minute != null ? draft.hour * 60 + draft.minute : null);
  // Follow a controlled value when it changes from outside; a part being cleared here leaves the others alone.
  const key = valueProp ? valueProp.hour * 60 + valueProp.minute : valueProp;
  // biome-ignore lint/correctness/useExhaustiveDependencies: key stands for the value
  useEffect(() => {
    if (key === undefined || key === reported.current) return;
    reported.current = key;
    setDraft(fromValue(valueProp));
  }, [key]);
  const update = (next: Draft) => {
    setDraft(next);
    const complete = next.hour != null && next.minute != null && (!h12 || next.period != null);
    const v = complete ? { hour: next.hour!, minute: next.minute! } : null;
    const k = v ? v.hour * 60 + v.minute : null;
    if (k !== reported.current) {
      reported.current = k;
      onValueChange?.(v);
    }
  };

  const parts: { type: Part | "literal"; value?: string }[] = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", hour12: h12 });
    return fmt.formatToParts(new Date(2026, 0, 1, 9, 5)).map((x) => (x.type === "hour" || x.type === "minute" || x.type === "dayPeriod" ? { type: x.type } : { type: "literal" as const, value: x.value }));
  }, [locale, h12]);

  const refs = useRef<Partial<Record<Part, HTMLSpanElement | null>>>({});
  const order = info.order;
  const focusPart = (p: Part | undefined) => p && refs.current[p]?.focus();
  const neighbor = (p: Part, dir: 1 | -1) => order[order.indexOf(p) + dir];

  // Typed digits collect in a buffer per part until the value can't grow, then focus moves on.
  const buffer = useRef("");
  const clearBuffer = () => (buffer.current = "");

  // Displayed hour: 1-12 on a 12-hour clock (0 shows as 12), 0-23 otherwise.
  const shownHour = draft.hour == null ? null : h12 ? draft.hour % 12 || 12 : draft.hour;
  // On a 12-hour clock the hour is kept in 0-23: AM until a period is chosen, then following it.
  const setHour = (shown: number) => (h12 ? update({ ...draft, hour: (shown % 12) + (draft.period ? 12 : 0) }) : update({ ...draft, hour: shown }));
  const setPeriod = (period: 0 | 1) => update({ ...draft, period, hour: draft.hour == null ? null : (draft.hour % 12) + (period ? 12 : 0) });

  const onKeyDown = (p: Part) => (e: KeyboardEvent<HTMLSpanElement>) => {
    if (disabled) return;
    const k = e.key;
    const handled = () => e.preventDefault();
    if (k === "ArrowLeft" || k === "ArrowRight") {
      handled();
      clearBuffer();
      const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
      return focusPart(neighbor(p, (k === "ArrowRight") !== rtl ? 1 : -1));
    }
    if (k === "Backspace" || k === "Delete") {
      handled();
      clearBuffer();
      if (p === "hour") return update({ ...draft, hour: null });
      if (p === "minute") return update({ ...draft, minute: null });
      return update({ ...draft, period: null });
    }
    if (p === "dayPeriod") {
      const letter = k.length === 1 ? k.toLocaleLowerCase(locale) : "";
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown"].includes(k)) return handled(), setPeriod(draft.period === 1 ? 0 : 1);
      if (k === "Home") return handled(), setPeriod(0);
      if (k === "End") return handled(), setPeriod(1);
      const hit = info.periods.findIndex((name, i) => letter && (name.toLocaleLowerCase(locale).startsWith(letter) || letter === (i === 0 ? "a" : "p")));
      if (hit >= 0) return handled(), setPeriod(hit as 0 | 1), focusPart(neighbor(p, 1));
      return;
    }
    const isHour = p === "hour";
    const [min, max] = isHour ? (h12 ? [1, 12] : [0, 23]) : [0, 59];
    const current = isHour ? shownHour : draft.minute;
    const set = (n: number) => (isHour ? setHour(n) : update({ ...draft, minute: n }));
    const wrap = (n: number) => ((((n - min) % (max - min + 1)) + (max - min + 1)) % (max - min + 1)) + min;
    const step = isHour ? 1 : minuteStep;
    const big = isHour ? (h12 ? 3 : 6) : 10;
    const moves: Record<string, () => number> = {
      ArrowUp: () => (current == null ? (isHour ? new Date().getHours() % (h12 ? 12 : 24) || (h12 ? 12 : 0) : 0) : wrap(current + step)),
      ArrowDown: () => (current == null ? (isHour ? new Date().getHours() % (h12 ? 12 : 24) || (h12 ? 12 : 0) : 0) : wrap(current - step)),
      PageUp: () => wrap((current ?? min) + big),
      PageDown: () => wrap((current ?? min) - big),
      Home: () => min,
      End: () => max,
    };
    if (moves[k]) {
      handled();
      clearBuffer();
      return set(moves[k]!());
    }
    const d = digitOf(k);
    if (d != null) {
      handled();
      let text = buffer.current + d;
      if (Number(text) > max) text = String(d); // too big: start over with this digit
      buffer.current = text;
      const typed = Number(text);
      // A leading 0 on a 12-hour clock waits for the second digit.
      if (typed >= min) set(typed);
      // Move on once another digit could only overflow.
      if (typed * 10 > max || text.length >= 2) {
        clearBuffer();
        focusPart(neighbor(p, 1));
      }
    }
  };

  const label = (p: Part) => (p === "hour" ? "Hour" : p === "minute" ? "Minute" : "AM/PM");
  const segment = (p: Part) => {
    let text: string;
    let now: number | undefined;
    let valueText: string | undefined;
    const [min, max] = p === "hour" ? (h12 ? [1, 12] : [0, 23]) : p === "minute" ? [0, 59] : [0, 1];
    if (p === "hour") {
      now = shownHour ?? undefined;
      text = shownHour == null ? "––" : h12 ? digits.format(shownHour) : twoDigits.format(shownHour);
      valueText = shownHour == null ? "Empty" : h12 && draft.period != null ? `${shownHour} ${info.periods[draft.period]}` : String(shownHour);
    } else if (p === "minute") {
      now = draft.minute ?? undefined;
      text = draft.minute == null ? "––" : twoDigits.format(draft.minute);
      valueText = draft.minute == null ? "Empty" : pad(draft.minute);
    } else {
      now = draft.period ?? undefined;
      text = draft.period == null ? info.periods[0].replace(/./g, "–").slice(0, 2) : info.periods[draft.period];
      valueText = draft.period == null ? "Empty" : info.periods[draft.period];
    }
    const empty = now == null;
    return (
      <span
        key={p}
        ref={(el) => {
          refs.current[p] = el;
        }}
        className="sui-timepicker-segment"
        role="spinbutton"
        tabIndex={disabled ? -1 : 0}
        aria-label={label(p)}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={now}
        aria-valuetext={valueText}
        aria-disabled={disabled || undefined}
        data-placeholder={empty ? "" : undefined}
        inputMode={p === "dayPeriod" ? undefined : "numeric"}
        onKeyDown={onKeyDown(p)}
        onFocus={clearBuffer}
      >
        {text}
      </span>
    );
  };

  const [focused, setFocused] = useState(false);
  const complete = draft.hour != null && draft.minute != null && (!h12 || draft.period != null);
  return (
    // biome-ignore lint/a11y/useSemanticElements: a group of spin buttons, as the WAI-ARIA date field pattern
    <div
      role="group"
      className={cx("sui-input sui-timepicker", className)}
      // A time reads left to right in right-to-left pages too (hours before minutes), so Left and Right stay physical.
      dir="ltr"
      data-size={size}
      data-focused={focused ? "" : undefined}
      data-invalid={invalid ? "" : undefined}
      data-disabled={disabled ? "" : undefined}
      aria-invalid={invalid || undefined}
      aria-disabled={disabled || undefined}
      {...aria}
      onFocus={() => setFocused(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setFocused(false)}
      onPointerDown={(e) => {
        // A press on the box, not a part, edits the first empty part (or the first part).
        if (e.target !== e.currentTarget || disabled) return;
        e.preventDefault();
        focusPart(order.find((p) => (p === "hour" ? draft.hour : p === "minute" ? draft.minute : draft.period) == null) ?? order[0]);
      }}
    >
      {parts.map((x, i) =>
        x.type === "literal" ? (
          <span key={`l${i}`} className="sui-timepicker-separator" aria-hidden="true">
            {x.value}
          </span>
        ) : (
          segment(x.type)
        ),
      )}
      {name && <input type="hidden" name={name} value={complete ? `${pad(draft.hour!)}:${pad(draft.minute!)}` : ""} />}
    </div>
  );
}
