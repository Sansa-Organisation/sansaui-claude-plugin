"use client";

import { Input as BaseInput } from "@base-ui/react/input";
import { Popover as BasePopover } from "@base-ui/react/popover";
import { type CSSProperties, type FocusEvent, type KeyboardEvent, type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { cx } from "./lib";
import { Calendar } from "./calendar";
import { addDays, compareDays, type DateRange, datePlaceholder, formatNumericDate, parseDate, sameDay, startOfDay } from "./dates";
import { useLocale, useSansa } from "./provider";
import { CalendarIcon, CloseIcon } from "./icon-set";
import { dayIn, usePageClock } from "./page-clock";
import { dayToDate, parseDay } from "./schedule-dates";

/** Whether a media query matches, kept in sync. Server renders assume it doesn't. */
function useMedia(query: string) {
  return useSyncExternalStore(
    (on) => {
      const m = matchMedia(query);
      m.addEventListener("change", on);
      return () => m.removeEventListener("change", on);
    },
    () => matchMedia(query).matches,
    () => false,
  );
}

interface PickerCommon {
  min?: Date | null;
  max?: Date | null;
  isDateDisabled?: (date: Date) => boolean;
  /** BCP 47 locale for typing, names and the week start. Default: the page's. */
  locale?: string;
  weekStart?: number;
  /** Today, for tests and demos. */
  today?: Date;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  invalid?: boolean;
  name?: string;
  "aria-label"?: string;
  className?: string;
}

export interface DatePickerProps extends PickerCommon {
  value?: Date | null;
  defaultValue?: Date | null;
  onValueChange?: (value: Date | null) => void;
  placeholder?: string;
  /** Shows a button that empties the field. Turn it off where a date is required. Default true. */
  clearable?: boolean;
}

/** Holds the popover's open state, the field's focus and the frame shared by both pickers. */
function usePicker(disabled?: boolean) {
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const focusProps = {
    onFocus: () => setFocused(true),
    onBlur: (e: FocusEvent<HTMLDivElement>) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setFocused(false),
  };
  // Opens from the keyboard as a combobox does: Alt+Down Arrow.
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.altKey && e.key === "ArrowDown" && !disabled) {
      e.preventDefault();
      setOpen(true);
    }
  };
  const initialFocus = () => popup.current?.querySelector<HTMLElement>('.sui-calendar-day[tabindex="0"]') ?? true;
  return { open, setOpen, focused, root, popup, focusProps, onKeyDown, initialFocus };
}

function PickerPopup({ picker, children, style }: { picker: ReturnType<typeof usePicker>; children: ReactNode; style?: CSSProperties }) {
  const { container } = useSansa();
  return (
    <BasePopover.Portal container={container}>
      <BasePopover.Positioner className="sui-popover-positioner" anchor={picker.root} side="bottom" align="start" sideOffset={6} collisionPadding={8}>
        <BasePopover.Popup ref={picker.popup} className="sui-popover sui-datepicker-popup" initialFocus={picker.initialFocus} style={style}>
          {children}
        </BasePopover.Popup>
      </BasePopover.Positioner>
    </BasePopover.Portal>
  );
}

const describe = (d: Date | null, locale?: string) => (d ? new Intl.DateTimeFormat(locale, { dateStyle: "full" }).format(d) : null);

/**
 * A date field: type the date in the locale's order, or open the calendar. Enter or leaving the field reads what was
 * typed; something that isn't an allowed day marks the field invalid and keeps the text so it can be fixed.
 */
export function DatePicker({ value: valueProp, defaultValue = null, onValueChange, placeholder, min, max, isDateDisabled, locale: ownLocale, weekStart, today, size = "md", disabled, invalid, name, clearable = true, className, ...rest }: DatePickerProps) {
  const locale = useLocale(ownLocale);
  const [own, setOwn] = useState<Date | null>(defaultValue);
  const value = valueProp !== undefined ? valueProp : own;
  const setValue = (d: Date | null) => {
    if (valueProp === undefined) setOwn(d);
    onValueChange?.(d);
  };
  const allowed = (d: Date) => !((min && compareDays(d, min) < 0) || (max && compareDays(d, max) > 0) || isDateDisabled?.(d));

  const [text, setText] = useState(() => (value ? formatNumericDate(value, locale) : ""));
  const [bad, setBad] = useState(false);
  // Show the value as the locale writes it whenever it changes.
  const time = value?.getTime();
  // biome-ignore lint/correctness/useExhaustiveDependencies: the time stands for the date
  useEffect(() => {
    setText(value ? formatNumericDate(value, locale) : "");
    setBad(false);
  }, [time, locale]);

  const commit = () => {
    if (!text.trim()) {
      setBad(false);
      if (value) setValue(null);
      return;
    }
    const d = parseDate(text, locale);
    if (!d || !allowed(d)) return setBad(true);
    setBad(false);
    setText(formatNumericDate(d, locale));
    if (!sameDay(d, value)) setValue(d);
  };

  const picker = usePicker(disabled);
  const input = useRef<HTMLInputElement>(null);
  const label = rest["aria-label"];
  const isInvalid = invalid || bad;

  return (
    <BasePopover.Root open={picker.open} onOpenChange={(o) => picker.setOpen(o)}>
      <div
        ref={picker.root}
        className={cx("sui-input sui-datepicker", className)}
        data-size={size}
        data-range="false"
        data-focused={picker.focused ? "" : undefined}
        data-invalid={isInvalid ? "" : undefined}
        data-disabled={disabled ? "" : undefined}
        data-open={picker.open ? "" : undefined}
        {...picker.focusProps}
        onPointerDown={(e) => e.target === e.currentTarget && (e.preventDefault(), input.current?.focus())}
      >
        <BaseInput
          ref={input}
          className="sui-datepicker-input"
          value={text}
          name={name}
          disabled={disabled}
          aria-label={label}
          aria-invalid={isInvalid || undefined}
          placeholder={placeholder ?? datePlaceholder(locale)}
          inputMode="numeric"
          autoComplete="off"
          onValueChange={(v) => {
            setText(v);
            setBad(false);
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            picker.onKeyDown(e);
            if (e.key === "Enter") commit();
          }}
        />
        {clearable && text && !disabled && (
          <button
            type="button"
            className="sui-datepicker-clear"
            aria-label="Clear date"
            onClick={() => {
              setText("");
              setBad(false);
              setValue(null);
              input.current?.focus();
            }}
          >
            <CloseIcon />
          </button>
        )}
        <BasePopover.Trigger
          className="sui-datepicker-trigger"
          disabled={disabled}
          aria-label={value ? `Choose date, ${describe(value, locale)}` : "Choose date"}
        >
          <CalendarIcon />
        </BasePopover.Trigger>
      </div>
      <PickerPopup picker={picker}>
        <BasePopover.Title style={hidden}>
          {label ?? "Choose date"}
        </BasePopover.Title>
        <Calendar
          value={value}
          onValueChange={(d) => {
            setValue(d);
            picker.setOpen(false);
          }}
          min={min}
          max={max}
          isDateDisabled={isDateDisabled}
          locale={locale}
          weekStart={weekStart}
          today={today}
        />
      </PickerPopup>
    </BasePopover.Root>
  );
}

const hidden: CSSProperties = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap", margin: 0 };

export interface DateRangePreset {
  label: string;
  range: (today: Date) => { start: Date; end: Date };
}

/** Ranges that end today. */
export const lastDays = (n: number, label = `Last ${n} days`): DateRangePreset => ({ label, range: (t) => ({ start: addDays(t, -(n - 1)), end: t }) });
const defaultPresets = [lastDays(7), lastDays(30), lastDays(90)];

export interface DateRangePickerProps extends PickerCommon {
  value?: DateRange;
  defaultValue?: DateRange;
  onValueChange?: (value: DateRange) => void;
  /** Rows beside the calendar. Default: the last 7, 30 and 90 days. Pass [] for none. */
  presets?: DateRangePreset[];
  startLabel?: string;
  endLabel?: string;
}

/**
 * A start and an end date in one field. The calendar shows two months on wide screens and one on phones; the
 * presets sit beside it, or above it on a phone. Choosing the second day closes it.
 */
export function DateRangePicker({ value: valueProp, defaultValue = { start: null, end: null }, onValueChange, presets = defaultPresets, startLabel = "Start date", endLabel = "End date", min, max, isDateDisabled, locale: ownLocale, weekStart, today: todayProp, size = "md", disabled, invalid, name, className, ...rest }: DateRangePickerProps) {
  const locale = useLocale(ownLocale);
  const [own, setOwn] = useState<DateRange>(defaultValue);
  const value = valueProp ?? own;
  const setValue = (r: DateRange) => {
    if (valueProp === undefined) setOwn(r);
    onValueChange?.(r);
  };
  const { now, zone, mark } = usePageClock(undefined, 60_000);
  const today = todayProp ? startOfDay(todayProp) : dayToDate(parseDay(dayIn(now, zone))!);
  const allowed = (d: Date) => !((min && compareDays(d, min) < 0) || (max && compareDays(d, max) > 0) || isDateDisabled?.(d));

  const fmt = (d: Date | null) => (d ? formatNumericDate(d, locale) : "");
  const [texts, setTexts] = useState(() => [fmt(value.start), fmt(value.end)] as [string, string]);
  const [bad, setBad] = useState<[boolean, boolean]>([false, false]);
  const startTime = value.start?.getTime();
  const endTime = value.end?.getTime();
  // biome-ignore lint/correctness/useExhaustiveDependencies: the times stand for the dates
  useEffect(() => {
    setTexts([fmt(value.start), fmt(value.end)]);
    setBad([false, false]);
  }, [startTime, endTime, locale]);

  const commit = (i: 0 | 1) => {
    const t = texts[i].trim();
    const d = t ? parseDate(t, locale) : null;
    const ok = !t || (!!d && allowed(d));
    setBad((b) => (i === 0 ? [!ok, b[1]] : [b[0], !ok]));
    if (!ok) return;
    const next = i === 0 ? { start: d, end: value.end } : { start: value.start, end: d };
    // An end before the start swaps them, as choosing in the calendar does.
    if (next.start && next.end && compareDays(next.end, next.start) < 0) [next.start, next.end] = [next.end, next.start];
    if (!sameDay(next.start, value.start) || !sameDay(next.end, value.end) || (!next.start !== !value.start) || (!next.end !== !value.end)) setValue(next);
    else setTexts([fmt(value.start), fmt(value.end)]);
  };

  const picker = usePicker(disabled);
  const wide = useMedia("(min-width: 640px)");
  const startInput = useRef<HTMLInputElement>(null);
  const isInvalid = invalid || bad[0] || bad[1];
  const label = rest["aria-label"];
  const placeholder = datePlaceholder(locale);
  const active = presets.find((p) => {
    const r = p.range(today);
    return sameDay(r.start, value.start) && sameDay(r.end, value.end);
  });

  const field = (i: 0 | 1) => (
    <input
      ref={i === 0 ? startInput : undefined}
      className="sui-datepicker-input"
      value={texts[i]}
      name={name ? `${name}-${i === 0 ? "start" : "end"}` : undefined}
      disabled={disabled}
      aria-label={label ? `${label}, ${i === 0 ? startLabel : endLabel}` : i === 0 ? startLabel : endLabel}
      aria-invalid={bad[i] || invalid || undefined}
      placeholder={placeholder}
      inputMode="numeric"
      autoComplete="off"
      onChange={(e) => {
        const v = e.target.value;
        setTexts((t) => (i === 0 ? [v, t[1]] : [t[0], v]));
        setBad((b) => (i === 0 ? [false, b[1]] : [b[0], false]));
      }}
      onBlur={() => commit(i)}
      onKeyDown={(e) => {
        picker.onKeyDown(e);
        if (e.key === "Enter") commit(i);
      }}
    />
  );

  return (
    <BasePopover.Root open={picker.open} onOpenChange={(o) => picker.setOpen(o)}>
      <div
        {...mark}
        ref={picker.root}
        role="group"
        aria-label={label}
        className={cx("sui-input sui-datepicker", className)}
        data-size={size}
        data-range="true"
        data-focused={picker.focused ? "" : undefined}
        data-invalid={isInvalid ? "" : undefined}
        data-disabled={disabled ? "" : undefined}
        data-open={picker.open ? "" : undefined}
        {...picker.focusProps}
        onPointerDown={(e) => e.target === e.currentTarget && (e.preventDefault(), startInput.current?.focus())}
      >
        {field(0)}
        <span className="sui-datepicker-separator" aria-hidden="true">
          –
        </span>
        {field(1)}
        {(texts[0] || texts[1]) && !disabled && (
          <button
            type="button"
            className="sui-datepicker-clear"
            aria-label="Clear dates"
            onClick={() => {
              setTexts(["", ""]);
              setBad([false, false]);
              setValue({ start: null, end: null });
              startInput.current?.focus();
            }}
          >
            <CloseIcon />
          </button>
        )}
        <BasePopover.Trigger className="sui-datepicker-trigger" disabled={disabled} aria-label="Choose dates">
          <CalendarIcon />
        </BasePopover.Trigger>
      </div>
      <PickerPopup picker={picker} style={{ flexDirection: wide ? "row" : "column" }}>
        <BasePopover.Title style={hidden}>{label ?? "Choose dates"}</BasePopover.Title>
        {presets.length > 0 && (
          <div className="sui-datepicker-presets" role="group" aria-label="Presets" style={{ "--_lx": wide ? 1 : 0, "--_ly": wide ? 0 : 1 } as CSSProperties}>
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                className="sui-datepicker-preset"
                aria-pressed={p === active}
                data-selected={p === active ? "" : undefined}
                onClick={() => {
                  setValue(p.range(today));
                  picker.setOpen(false);
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
        <Calendar
          mode="range"
          months={wide ? 2 : 1}
          defaultMonth={value.start ?? undefined}
          value={value}
          onValueChange={(r) => {
            setValue(r);
            if (r.start && r.end) picker.setOpen(false);
          }}
          min={min}
          max={max}
          isDateDisabled={isDateDisabled}
          locale={locale}
          weekStart={weekStart}
          today={todayProp}
        />
      </PickerPopup>
    </BasePopover.Root>
  );
}
