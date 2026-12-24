"use client";

/** Amounts of money as a locale writes them, on Intl. Plain functions, so the tests can import them. */

export interface CurrencyFormat {
  symbol: string;
  /** Whether the locale writes a space between the symbol and the number: € 1 in Dutch, $1 in English. */
  spaced: boolean;
  /** Whether the locale itself reads right to left. In a right-to-left page, amounts of any other locale still read left to right. */
  rtl: boolean;
  /** Where the locale puts the symbol. */
  side: "start" | "end";
  decimal: string;
  digits: number;
  /** The currency's name, for screen readers. */
  name: string;
  /** Groups the digits of a whole number the way the locale does (1,234,567 or 12,34,567). */
  group: (digits: string) => string;
  /**
   * How the locale writes a negative amount, in order: the sign ("-" or "−"), the parentheses of accounting style,
   * the symbol and the number. en-US: - $ 1; nl-NL: € - 1; de-DE: - 1 €; en-US accounting: ( $ 1 ).
   */
  negative: NegativeToken[];
  /** The locale's minus sign. */
  minus: string;
}

export type NegativeToken = "sign" | "open" | "close" | "symbol" | "number";

/** Bidi marks Intl adds around signs in Arabic and Hebrew; the box lays its parts out itself. */
const bidi = /[\u061c\u200e\u200f]/g;

function negativePattern(locale: string | undefined, currency: string, accounting: boolean) {
  const parts = new Intl.NumberFormat(locale, { style: "currency", currency, currencySign: accounting ? "accounting" : "standard", numberingSystem: "latn" }).formatToParts(-1234.5);
  const tokens: NegativeToken[] = [];
  let minus = "-";
  for (const p of parts) {
    const v = p.value.replace(bidi, "");
    if (p.type === "minusSign") (tokens.push("sign"), (minus = v || "-"));
    else if (p.type === "currency") tokens.push("symbol");
    else if (p.type === "integer") tokens.includes("number") || tokens.push("number");
    else if (p.type === "literal") {
      if (v.includes("(")) tokens.push("open");
      if (v.includes(")")) tokens.push("close");
    }
  }
  return { tokens, minus };
}

/** How a locale writes amounts of one currency, read from Intl. */
export function currencyFormat(locale: string | undefined, currency: string, accounting = false): CurrencyFormat {
  const nf = new Intl.NumberFormat(locale, { style: "currency", currency, numberingSystem: "latn" });
  const parts = nf.formatToParts(1234.5);
  const at = (type: string) => parts.findIndex((p) => p.type === type);
  const whole = new Intl.NumberFormat(locale, { maximumFractionDigits: 0, numberingSystem: "latn" });
  let name = currency;
  try {
    name = new Intl.DisplayNames(locale, { type: "currency" }).of(currency) ?? currency;
  } catch {}
  return {
    // The full-width yen sign Japanese text uses sits off the line in other fonts; the plain one reads the same.
    symbol: (parts[at("currency")]?.value ?? currency).replace("\uffe5", "\u00a5"),
    spaced: /\s/.test(parts[at("currency") + (at("currency") < at("integer") ? 1 : -1)]?.value ?? ""),
    rtl: /^(ar|ckb|dv|fa|he|ps|sd|ug|ur|yi)\b/.test(nf.resolvedOptions().locale),
    side: at("currency") < at("integer") ? "start" : "end",
    decimal: parts.find((p) => p.type === "decimal")?.value ?? ".",
    digits: nf.resolvedOptions().maximumFractionDigits ?? 2,
    name,
    group: (digits) => (digits ? whole.format(BigInt(digits)) : ""),
    ...(() => {
      const n = negativePattern(locale, currency, accounting);
      return { negative: n.tokens, minus: n.minus };
    })(),
  };
}

export const isDigit = (ch: string) => ch >= "0" && ch <= "9";

/**
 * Reads typed text as an amount: digits, and the decimals after the first decimal separator, cut to the currency's
 * count. A "." also starts the decimals where the locale's separator is a comma and "." is not its grouping mark.
 */
export function readAmount(text: string, f: CurrencyFormat) {
  const grouping = f.group("1000").replace(/\d/g, "");
  const decimalKeys = new Set([f.decimal, ...(f.decimal !== "." && !grouping.includes(".") ? ["."] : [])]);
  let int = "";
  let frac = "";
  let point = false;
  for (const ch of text) {
    if (isDigit(ch)) point ? frac.length < f.digits && (frac += ch) : (int += ch);
    else if (decimalKeys.has(ch) && !point && f.digits > 0) point = true;
  }
  int = int.replace(/^0+(?=\d)/, "");
  if (point && !int) int = "0";
  const shown = f.group(int) + (point ? f.decimal + frac : "");
  const value = int || frac ? Number(`${int || "0"}.${frac || "0"}`) : null;
  return { shown, value };
}

/** The amount as the locale writes it, with all the currency's decimals. */
export const formatAmount = (value: number | null | undefined, f: CurrencyFormat) => {
  if (value == null || Number.isNaN(value)) return "";
  const [int, frac = ""] = Math.abs(value).toFixed(f.digits).split(".");
  return f.group(int!) + (f.digits ? f.decimal + frac : "");
};

/** Characters that change the sign as they are typed: a minus (ASCII, Unicode or the locale's), a parenthesis, a plus. */
const signChars = /[-\u2212()+]/g;

/**
 * What typed sign characters ask for: "toggle" for a minus or a parenthesis (pressed again it turns the amount
 * positive, as a ± key does), "positive" for a plus, or null.
 */
export function signChange(text: string): "toggle" | "positive" | null {
  const found = text.match(signChars);
  if (!found) return null;
  return found.includes("+") ? "positive" : "toggle";
}

/** The text without sign characters, and the caret moved back over any it skipped. */
export function stripSigns(text: string, caret: number) {
  const before = text.slice(0, caret).replace(signChars, "");
  return { text: text.replace(signChars, ""), caret: before.length };
}
