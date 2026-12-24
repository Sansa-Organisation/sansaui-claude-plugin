"use client";

import { Field as BaseField } from "@base-ui/react/field";
import { type ReactNode, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cx } from "./lib";
import { AddonSelect, caretAfter } from "./field-addon";
import { currencyFormat, formatAmount, isDigit, readAmount, signChange, stripSigns } from "./money";
import { useLocale, useSansa } from "./provider";

export { type CurrencyFormat, currencyFormat, formatAmount, readAmount } from "./money";

export interface MoneyInputProps {
  label?: ReactNode;
  description?: ReactNode;
  /** Shown when invalid. */
  error?: ReactNode;
  invalid?: boolean;
  disabled?: boolean;
  value?: number | null;
  defaultValue?: number | null;
  onValueChange?: (value: number | null) => void;
  /** ISO 4217 code, e.g. "EUR". */
  currency?: string;
  defaultCurrency?: string;
  onCurrencyChange?: (currency: string) => void;
  /** Shows a currency picker joined to the box. */
  currencies?: string[];
  /** Places the symbol and sets the separators. Defaults to the page's language. */
  locale?: string;
  placeholder?: string;
  name?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  "aria-label"?: string;
  /** Lets the amount go below zero: typing a minus or a parenthesis turns the sign, a plus turns it back. */
  allowNegative?: boolean;
  /** How a negative amount is shown: the locale's minus sign, or its accounting form, in parentheses where it uses them. */
  negativeStyle?: "sign" | "accounting";
}

const fitsContent = typeof CSS !== "undefined" && CSS.supports?.("field-sizing", "content");

/** An amount of money in the influence's field box, with the symbol where the locale puts it. */
export function MoneyInput({
  label,
  description,
  error,
  invalid,
  disabled,
  value: valueProp,
  defaultValue = null,
  onValueChange,
  currency: currencyProp,
  defaultCurrency = "USD",
  onCurrencyChange,
  currencies,
  locale: ownLocale,
  placeholder,
  name,
  size = "md",
  className,
  "aria-label": ariaLabel,
  allowNegative = false,
  negativeStyle = "sign",
}: MoneyInputProps) {
  const [ownCurrency, setOwnCurrency] = useState(defaultCurrency);
  const currency = currencyProp ?? ownCurrency;
  const locale = useLocale(ownLocale);
  const { dir } = useSansa();
  const f = useMemo(() => currencyFormat(locale, currency, negativeStyle === "accounting"), [locale, currency, negativeStyle]);
  const [own, setOwn] = useState(defaultValue);
  const value = valueProp !== undefined ? valueProp : own;
  // The sign is kept apart from the digits, so a minus typed before any digit holds until they come.
  const [negOwn, setNeg] = useState(() => allowNegative && value != null && value < 0);
  const neg = allowNegative && (value != null && value !== 0 ? value < 0 : negOwn);
  const signed = (abs: number | null, n: boolean) => (abs == null ? null : n && abs !== 0 ? -abs : abs);
  const [text, setText] = useState(() => formatAmount(value, f));
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const focused = useRef(false);

  const setValue = (next: number | null) => {
    if (valueProp === undefined) setOwn(next);
    if (next !== value) onValueChange?.(next);
  };

  // A value or currency set from outside is shown in full, unless it is what is being typed.
  const shownFor = useRef({ value, f });
  useLayoutEffect(() => {
    const last = shownFor.current;
    shownFor.current = { value, f };
    if (last.f !== f) {
      // A currency with fewer decimals rounds the amount.
      const rounded = value == null ? null : Number(value.toFixed(f.digits));
      if (rounded !== value) setValue(rounded);
      setText(focused.current ? readAmount(formatAmount(rounded, f), f).shown : formatAmount(rounded, f));
    } else if (signed(readAmount(text, f).value, neg) !== value) {
      setText(formatAmount(value, f));
      if (value == null && last.value != null) setNeg(false);
    }
  }, [value, f]);

  useLayoutEffect(() => {
    if (caret.current != null && input.current) input.current.setSelectionRange(caret.current, caret.current), (caret.current = null);
  });

  const onChange = (typed: string, typedAt: number, backspace: boolean) => {
    // Sign characters turn the sign and are not kept in the text.
    const change = allowNegative ? signChange(typed) : null;
    const { text: raw0, caret: at0 } = stripSigns(typed, typedAt);
    let raw = raw0;
    let at = at0;
    const nextNeg = change === "toggle" ? !neg : change === "positive" ? false : neg;
    if (change) {
      setNeg(nextNeg);
      setSaid(nextNeg ? "Negative" : "Positive");
    }
    // Backspace over a grouping mark removes the digit before it, rather than nothing.
    if (backspace && readAmount(raw, f).shown === text) {
      let i = at - 1;
      while (i >= 0 && !isDigit(raw[i]!)) i--;
      if (i >= 0) (raw = raw.slice(0, i) + raw.slice(i + 1)), (at = i);
    }
    // The caret stays after the same digit (or separator) it followed, however the grouping moved.
    const before = readAmount(raw.slice(0, at), f).shown;
    const next = readAmount(raw, f);
    const counted = (s: string) => [...s].filter((ch) => isDigit(ch) || ch === f.decimal).length;
    setText(next.shown);
    caret.current = caretAfter(next.shown, counted(before), (ch) => isDigit(ch) || ch === f.decimal);
    setValue(signed(next.value, nextNeg));
  };
  const [said, setSaid] = useState("");

  // The parts sit in one DOM order and the locale's order comes from CSS order, so the field is never moved (and never
  // loses focus) when the sign turns: en-US -$1.00, nl-NL € -1,00, de-DE -1,00 €, accounting ($1.00).
  const tokens = neg ? f.negative : f.side === "start" ? (["symbol", "number"] as const) : (["number", "symbol"] as const);
  // Negative orders, so the currency picker (order 0) stays last.
  // An amount written left to right keeps its order in a right-to-left page (-$42.50, not 42.50$-): the parts run the
  // other way along the line, and the field is as wide as its text so they stay together.
  const flip = dir === "rtl" && !f.rtl;
  const order = (t: string) => ({ order: (tokens as readonly string[]).indexOf(t) * (flip ? -1 : 1) - 10 });
  const after = flip ? "marginInlineStart" : "marginInlineEnd";
  const ahead = flip ? "marginInlineEnd" : "marginInlineStart";
  const fit = flip || (tokens as readonly string[]).includes("close");
  const mark = (t: "sign" | "open" | "close", text: string) =>
    (tokens as readonly string[]).includes(t) && (
      // Signs and parentheses close up on their neighbor, as the locale writes them, instead of taking the affix gap.
      // Set left to right in a flipped amount, so parentheses are not mirrored; their margins then follow the amount too.
      <span className="sui-moneyinput-affix" aria-hidden="true" dir={flip ? "ltr" : undefined} style={{ ...order(t), [t === "close" ? "marginInlineStart" : "marginInlineEnd"]: "calc(-1 * var(--sui-moneyinput-affix-gap, 0px))" }}>
        {text}
      </span>
    );
  const affix = (
    <span className="sui-moneyinput-affix" aria-hidden="true" style={{ ...order("symbol"), ...(f.spaced ? { [f.side === "start" ? after : ahead]: "max(0px, 0.25em - var(--sui-moneyinput-affix-gap, 0px))" } : null) }}>
      {f.symbol}
    </span>
  );

  return (
    <BaseField.Root className="sui-field" invalid={invalid} disabled={disabled}>
      <div className={cx("sui-moneyinput", className)} data-size={size}>
        {label != null && <BaseField.Label className="sui-field-label">{label}</BaseField.Label>}
        <div
          className="sui-moneyinput-box"
          data-invalid={invalid ? "" : undefined}
          data-disabled={disabled ? "" : undefined}
          onMouseDown={(e) => {
            if (!(e.target as Element).closest("button, input")) e.preventDefault(), input.current?.focus();
          }}
        >
          {mark("open", "(")}
          {mark("sign", f.minus)}
          {affix}
          <BaseField.Control
            ref={input}
            className="sui-moneyinput-control"
            inputMode="decimal"
            autoComplete="off"
            value={text}
            placeholder={placeholder ?? formatAmount(0, f)}
            aria-label={ariaLabel}
            // With a closing parenthesis the field is as wide as its text, so the parenthesis closes on the number.
            style={fit ? { ...order("number"), flex: "0 1 auto", ...(fitsContent ? { fieldSizing: "content", minWidth: "1ch" } : { width: `calc(${Math.max(1, (text || formatAmount(0, f)).length)}ch + 2px)` }) } : order("number")}
            onKeyDown={(e) => {
              // Backspace at the very start takes the sign away, as if it were the first character.
              const el = e.currentTarget;
              if (allowNegative && neg && e.key === "Backspace" && el.selectionStart === 0 && el.selectionEnd === 0) {
                e.preventDefault();
                setNeg(false);
                setSaid("Positive");
                setValue(value == null ? null : Math.abs(value));
              }
            }}
            onChange={(e) =>
              onChange(e.currentTarget.value, e.currentTarget.selectionStart ?? e.currentTarget.value.length, (e.nativeEvent as InputEvent).inputType === "deleteContentBackward")
            }
            onFocus={() => (focused.current = true)}
            onBlur={() => {
              focused.current = false;
              setText(formatAmount(value, f));
            }}
          />
          {mark("close", ")")}
          {/* Takes the room the field gives up, so the currency picker stays at the far end. */}
          {flip && <span aria-hidden="true" style={{ flex: "1 1 0", order: -1 }} />}
          {currencies && currencies.length > 0 && (
            <AddonSelect
              className="sui-moneyinput-addon"
              label="Currency"
              size={size}
              disabled={disabled}
              value={currency}
              onValueChange={(c) => {
                if (currencyProp === undefined) setOwnCurrency(c);
                onCurrencyChange?.(c);
              }}
              options={currencies.map((c) => ({ value: c, short: c, label: `${c}  ${currencyFormat(locale, c).name}` }))}
            />
          )}
        </div>
        <BaseField.Description className="sui-moneyinput-status">
          {neg ? "Negative amount" : "Amount"} in {f.name}.
        </BaseField.Description>
        {allowNegative && (
          <span className="sui-moneyinput-status" aria-live="polite">
            {said}
          </span>
        )}
        {name && <input type="hidden" name={name} value={value ?? ""} />}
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
