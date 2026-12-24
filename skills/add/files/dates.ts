"use client";

/**
 * Calendar arithmetic and locale data for the date and time components, on plain Date and Intl. Every date is a
 * local calendar day at midnight; times of day are kept apart as { hour, minute }.
 */

export interface DateRange {
  start: Date | null;
  end: Date | null;
}

export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Same day number in another month, clamped to that month's length (Jan 31 + 1 month = Feb 28). */
export function addMonths(d: Date, n: number) {
  const first = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return new Date(first.getFullYear(), first.getMonth(), Math.min(d.getDate(), last));
}

export const sameDay = (a: Date | null | undefined, b: Date | null | undefined) =>
  !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
export const sameMonth = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
/** Negative when a is the earlier day. */
export const compareDays = (a: Date, b: Date) => startOfDay(a).getTime() - startOfDay(b).getTime();
export const monthsBetween = (a: Date, b: Date) => (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());

export const clampDay = (d: Date, min?: Date | null, max?: Date | null) => {
  if (min && compareDays(d, min) < 0) return startOfDay(min);
  if (max && compareDays(d, max) > 0) return startOfDay(max);
  return d;
};

/** The locale the page resolves to when none is given. */
export const resolveLocale = (locale?: string) => new Intl.DateTimeFormat(locale).resolvedOptions().locale;

// Regions whose week starts on Sunday or Saturday (CLDR weekData), for engines without Intl.Locale week info.
const sundayRegions = new Set("AG AS BD BR BS BT BW BZ CA CN CO DM DO ET GT GU HK HN ID IL IN JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW".split(" "));
const saturdayRegions = new Set("AE AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY".split(" "));

/** First day of the week for a locale, 0 for Sunday through 6 for Saturday. */
export function weekStartFor(locale?: string): number {
  try {
    const l = new Intl.Locale(resolveLocale(locale)) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
    const info = l.getWeekInfo?.() ?? l.weekInfo;
    if (info?.firstDay) return info.firstDay % 7;
    const region = l.maximize().region ?? "";
    if (sundayRegions.has(region)) return 0;
    if (saturdayRegions.has(region)) return 6;
  } catch {
    // Unknown locale: fall through to Monday, the ISO week.
  }
  return 1;
}

/** Six weeks starting on the week that holds the first of the month, so the grid keeps its height month to month. */
export function monthWeeks(month: Date, weekStart: number): Date[][] {
  const first = startOfMonth(month);
  const lead = (first.getDay() - weekStart + 7) % 7;
  const start = addDays(first, -lead);
  return Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)));
}

/** Weekday names in grid order: long for labels, short and narrow for display. */
export function weekdayNames(locale: string | undefined, weekStart: number) {
  const long = new Intl.DateTimeFormat(locale, { weekday: "long" });
  const short = new Intl.DateTimeFormat(locale, { weekday: "short" });
  const narrow = new Intl.DateTimeFormat(locale, { weekday: "narrow" });
  // 2023-01-01 was a Sunday.
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(2023, 0, 1 + ((weekStart + i) % 7));
    return { long: long.format(d), short: short.format(d), narrow: narrow.format(d) };
  });
}

type DatePart = "day" | "month" | "year";

/** The order of day, month and year in a locale's numeric date, and the separator it uses. */
export function dateFormatInfo(locale?: string) {
  const parts = new Intl.DateTimeFormat(locale, { year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(2026, 10, 23));
  const order = parts.filter((x) => x.type === "day" || x.type === "month" || x.type === "year").map((x) => x.type as DatePart);
  const separator = parts.find((x) => x.type === "literal")?.value ?? "/";
  return { order, separator };
}

/** A day as the locale writes it in numbers, e.g. 12/21/2026 or 21.12.2026: the form typed entry reads back. */
export const formatNumericDate = (d: Date, locale?: string) => new Intl.DateTimeFormat(locale, { year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/** What an empty field shows, in the locale's order: mm/dd/yyyy, dd.mm.yyyy, yyyy/mm/dd. */
export function datePlaceholder(locale?: string) {
  const { order, separator } = dateFormatInfo(locale);
  const token = { day: "dd", month: "mm", year: "yyyy" } as const;
  return order.map((p) => token[p]).join(separator.trim() || "/");
}

/**
 * Reads a typed date in the locale's numeric order. Any run of non-digits separates the parts, so 21.12.2026,
 * 21/12/2026 and 21 12 2026 all work; a leading four-digit year reads as ISO (2026-12-21) whatever the locale.
 * Two-digit years land in 2000-2099. Returns null for anything that isn't a real day.
 */
export function parseDate(text: string, locale?: string): Date | null {
  // Locales with other digits (Arabic-Indic, Devanagari…) are folded to ASCII first.
  const ascii = text.replace(/\p{Nd}/gu, (ch) => String(Number.parseInt(ch, 10) || digitValue(ch)));
  const nums = ascii.match(/\d+/g);
  if (!nums || nums.length !== 3) return null;
  let order = dateFormatInfo(locale).order;
  if (nums[0]!.length === 4) order = ["year", "month", "day"];
  const get = (p: DatePart) => Number(nums[order.indexOf(p)]);
  let year = get("year");
  const month = get("month");
  const day = get("day");
  if (nums[order.indexOf("year")]!.length <= 2) year += 2000;
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1 || year > 9999) return null;
  const d = new Date(year, month - 1, day);
  d.setFullYear(year);
  return d.getMonth() === month - 1 && d.getDate() === day ? d : null;
}

/** The value of a non-ASCII decimal digit: digits sit in runs of ten in Unicode, starting at a code point ending in 0. */
function digitValue(ch: string) {
  const code = ch.codePointAt(0)!;
  for (let zero = code; zero > code - 10; zero--) {
    if (!/\p{Nd}/u.test(String.fromCodePoint(zero - 1))) return code - zero;
  }
  return 0;
}

/** Whether the locale tells time on a 12-hour clock. */
export function uses12Hour(locale?: string) {
  const cycle = new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions().hourCycle;
  return cycle === "h11" || cycle === "h12";
}

export interface TimeValue {
  hour: number;
  minute: number;
}

/** The parts of a time in the locale's order, with its separator and the names of its two day periods. */
export function timeFormatInfo(locale: string | undefined, hour12: boolean) {
  const fmt = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", hour12 });
  const am = fmt.formatToParts(new Date(2026, 0, 1, 9, 5));
  const pm = fmt.formatToParts(new Date(2026, 0, 1, 21, 5));
  const order = am.filter((x) => x.type === "hour" || x.type === "minute" || x.type === "dayPeriod").map((x) => x.type as "hour" | "minute" | "dayPeriod");
  const i = am.findIndex((x) => x.type === "hour");
  const separator = am[i + 1]?.type === "literal" ? am[i + 1]!.value : ":";
  const period = (parts: Intl.DateTimeFormatPart[]) => parts.find((x) => x.type === "dayPeriod")?.value ?? "";
  return { order, separator, periods: [period(am), period(pm)] as [string, string] };
}

export const formatTime = (t: TimeValue, locale?: string, hour12?: boolean) =>
  new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", hour12 }).format(new Date(2026, 0, 1, t.hour, t.minute));

/** Month names in calendar order: long for labels, short for the month picker ("Jan", or "1月" where that is the short form). */
export function monthNames(locale?: string) {
  const long = new Intl.DateTimeFormat(locale, { month: "long" });
  const short = new Intl.DateTimeFormat(locale, { month: "short" });
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(2026, i, 1);
    return { long: long.format(d), short: short.format(d) };
  });
}

/**
 * The twelve years a year picker shows for a year. "decade": the decade and the two years after it (Fluent's
 * CalendarYear, 2020-2031). "padded": the decade with the last year before it and the first after it shown as outside
 * (Ant Design's year panel, 2019-2030).
 */
export function yearPage(year: number, layout: "decade" | "padded" = "decade") {
  const decade = Math.floor(year / 10) * 10;
  const from = layout === "padded" ? decade - 1 : decade;
  const years = Array.from({ length: 12 }, (_, i) => from + i);
  const inside = layout === "padded" ? { from: decade, to: decade + 9 } : { from, to: from + 11 };
  return { years, inside, outside: (y: number) => y < inside.from || y > inside.to };
}

/** A month (its first day) moved to another year, or a year's month, clamped to the allowed range by whole months. */
export const monthInRange = (m: Date, min?: Date | null, max?: Date | null) =>
  (!min || compareDays(new Date(m.getFullYear(), m.getMonth() + 1, 0), min) >= 0) && (!max || compareDays(startOfMonth(m), max) <= 0);
export const yearInRange = (y: number, min?: Date | null, max?: Date | null) => (!min || y >= min.getFullYear()) && (!max || y <= max.getFullYear());
