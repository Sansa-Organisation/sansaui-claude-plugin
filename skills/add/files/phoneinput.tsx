"use client";

import { Field as BaseField } from "@base-ui/react/field";
import { type ReactNode, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cx } from "./lib";
import { AddonSelect, caretAfter } from "./field-addon";
import { useLocale } from "./provider";

/**
 * Common countries: dialing code, how a national number is written (# is a digit), and whether a leading 0 is a
 * trunk prefix to drop from the international form. Patterns follow each country's usual written form for mobile
 * numbers; numbers of other lengths still go in, grouped as far as the pattern reaches.
 */
export const phoneCountries: Record<string, { dial: string; pattern: string; trunk?: boolean }> = {
  US: { dial: "1", pattern: "(###) ###-####" },
  CA: { dial: "1", pattern: "(###) ###-####" },
  MX: { dial: "52", pattern: "## #### ####" },
  BR: { dial: "55", pattern: "(##) #####-####" },
  AR: { dial: "54", pattern: "## ####-####", trunk: true },
  GB: { dial: "44", pattern: "#### ######", trunk: true },
  IE: { dial: "353", pattern: "## ### ####", trunk: true },
  FR: { dial: "33", pattern: "# ## ## ## ##", trunk: true },
  DE: { dial: "49", pattern: "#### #######", trunk: true },
  NL: { dial: "31", pattern: "# ########", trunk: true },
  BE: { dial: "32", pattern: "### ## ## ##", trunk: true },
  CH: { dial: "41", pattern: "## ### ## ##", trunk: true },
  AT: { dial: "43", pattern: "### #######", trunk: true },
  ES: { dial: "34", pattern: "### ### ###" },
  PT: { dial: "351", pattern: "### ### ###" },
  IT: { dial: "39", pattern: "### ### ####" },
  SE: { dial: "46", pattern: "##-### ## ##", trunk: true },
  NO: { dial: "47", pattern: "### ## ###" },
  DK: { dial: "45", pattern: "## ## ## ##" },
  FI: { dial: "358", pattern: "## ### ####", trunk: true },
  PL: { dial: "48", pattern: "### ### ###" },
  TR: { dial: "90", pattern: "### ### ## ##", trunk: true },
  IL: { dial: "972", pattern: "##-###-####", trunk: true },
  AE: { dial: "971", pattern: "## ### ####", trunk: true },
  SA: { dial: "966", pattern: "## ### ####", trunk: true },
  EG: { dial: "20", pattern: "### ### ####", trunk: true },
  NG: { dial: "234", pattern: "### ### ####", trunk: true },
  ZA: { dial: "27", pattern: "## ### ####", trunk: true },
  IN: { dial: "91", pattern: "##### #####", trunk: true },
  CN: { dial: "86", pattern: "### #### ####", trunk: true },
  JP: { dial: "81", pattern: "##-####-####", trunk: true },
  KR: { dial: "82", pattern: "##-####-####", trunk: true },
  SG: { dial: "65", pattern: "#### ####" },
  AU: { dial: "61", pattern: "### ### ###", trunk: true },
  NZ: { dial: "64", pattern: "## ### ####", trunk: true },
};

const isDigit = (ch: string) => ch >= "0" && ch <= "9";
const digitsOf = (s: string) => [...s].filter(isDigit).join("");

/** Writes national digits in the country's pattern, as far as they go; digits past the pattern follow it. */
export function formatPhone(digits: string, country: string) {
  const c = phoneCountries[country];
  if (!c || !digits) return digits;
  // A trunk 0 shifts the pattern by one digit, as people write it: 020 7946 0958.
  const pattern = c.trunk && digits[0] === "0" ? `0${c.pattern.replace(/^[^#]*/, "")}` : c.pattern;
  let out = "";
  let i = 0;
  for (const ch of pattern) {
    if (i >= digits.length) break;
    if (ch === "#" || (ch === "0" && out === "")) out += digits[i++];
    else out += ch;
  }
  return out + digits.slice(i);
}

/** The country whose dialing code starts an international number; the locale's own country wins a shared code. */
function fromInternational(digits: string, preferred: string, allowed: string[]) {
  let best: string | null = null;
  for (const code of allowed) {
    const dial = phoneCountries[code]?.dial;
    if (!dial || !digits.startsWith(dial)) continue;
    if (!best || dial.length > phoneCountries[best]!.dial.length || (dial === phoneCountries[best]!.dial && code === preferred)) best = code;
  }
  return best;
}

/** E.164: + and the dialing code, then the national number without its trunk 0. */
export function toE164(national: string, country: string) {
  const c = phoneCountries[country];
  if (!c || !national) return "";
  return `+${c.dial}${c.trunk ? national.replace(/^0/, "") : national}`;
}

export interface PhoneInputProps {
  label?: ReactNode;
  description?: ReactNode;
  /** Shown when invalid. */
  error?: ReactNode;
  invalid?: boolean;
  disabled?: boolean;
  /** E.164, e.g. "+442079460958". */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string, details: { country: string; national: string }) => void;
  /** ISO 3166 code, e.g. "GB". */
  country?: string;
  /** Defaults to the locale's region, then US. */
  defaultCountry?: string;
  onCountryChange?: (country: string) => void;
  /** Limits and orders the picker. */
  countries?: string[];
  /** Names the countries. Defaults to the page's language. */
  locale?: string;
  placeholder?: string;
  name?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  "aria-label"?: string;
}

const localeRegion = (locale: string) => {
  try {
    return new Intl.Locale(locale).maximize().region;
  } catch {
    return undefined;
  }
};

/** Splits an E.164 value into its country and national digits. */
function parse(value: string, preferred: string, allowed: string[]) {
  const digits = digitsOf(value);
  const country = fromInternational(digits, preferred, allowed) ?? preferred;
  return { country, national: digits.slice(phoneCountries[country]?.dial.length ?? 0) };
}

/** A phone number with a country picker, grouped the way the country writes it. */
export function PhoneInput({
  label,
  description,
  error,
  invalid,
  disabled,
  value: valueProp,
  defaultValue,
  onValueChange,
  country: countryProp,
  defaultCountry,
  onCountryChange,
  countries,
  locale,
  placeholder,
  name,
  size = "md",
  className,
  "aria-label": ariaLabel,
}: PhoneInputProps) {
  const allowed = useMemo(() => (countries ?? Object.keys(phoneCountries)).filter((c) => phoneCountries[c]), [countries]);
  const language = useLocale(locale);
  const fallback = useMemo(() => {
    const region = defaultCountry ?? localeRegion(language);
    return region && allowed.includes(region) ? region : allowed[0]!;
  }, [defaultCountry, language, allowed]);
  const initial = useMemo(() => parse(valueProp ?? defaultValue ?? "", fallback, allowed), []);
  const [ownCountry, setOwnCountry] = useState(initial.country);
  const country = countryProp ?? ownCountry;
  const [national, setNational] = useState(initial.national);
  // A + and digits that do not yet make a dialing code stay as typed until they do.
  const [draft, setDraft] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);

  const names = useMemo(() => {
    try {
      return new Intl.DisplayNames(language, { type: "region" });
    } catch {
      return null;
    }
  }, [language]);
  const nameOf = (code: string) => names?.of(code) ?? code;

  // A value set from outside replaces the number, unless it is the one being typed.
  useLayoutEffect(() => {
    if (valueProp === undefined || valueProp === toE164(national, country)) return;
    const next = parse(valueProp, country, allowed);
    setNational(next.national);
    if (countryProp === undefined) setOwnCountry(next.country);
  }, [valueProp]);

  useLayoutEffect(() => {
    if (caret.current != null && input.current) input.current.setSelectionRange(caret.current, caret.current), (caret.current = null);
  });

  const commit = (nextNational: string, nextCountry: string) => {
    setNational(nextNational);
    if (nextCountry !== country) {
      if (countryProp === undefined) setOwnCountry(nextCountry);
      onCountryChange?.(nextCountry);
    }
    onValueChange?.(toE164(nextNational, nextCountry), { country: nextCountry, national: nextNational });
  };

  const onChange = (raw: string, at: number, backspace: boolean) => {
    const shown = formatPhone(national, country);
    // Backspace over a space, dash or bracket removes the digit before it, rather than nothing.
    if (backspace && digitsOf(raw) === national && raw !== shown) {
      let i = at - 1;
      while (i >= 0 && !isDigit(raw[i]!)) i--;
      if (i >= 0) (raw = raw.slice(0, i) + raw.slice(i + 1)), (at = i);
    }
    let digits = digitsOf(raw);
    let before = digitsOf(raw.slice(0, at)).length;
    let nextCountry = country;
    // A number written internationally (typed, pasted or filled in) picks its country.
    const plus = raw.trimStart().startsWith("+") || raw.trimStart().startsWith("00");
    if (plus) {
      const all = raw.trimStart().startsWith("00") ? digits.slice(2) : digits;
      const found = fromInternational(all, country, allowed);
      if (found) {
        const cut = digits.length - all.length + phoneCountries[found]!.dial.length;
        nextCountry = found;
        digits = all.slice(phoneCountries[found]!.dial.length);
        before = Math.max(0, before - cut);
      } else {
        setDraft(raw.trimStart().slice(0, 6));
        if (national) commit("", country);
        return;
      }
    }
    setDraft(null);
    // E.164 allows 15 digits in all, dialing code included; a trunk 0 is not one of them.
    const c = phoneCountries[nextCountry]!;
    digits = digits.slice(0, 15 - c.dial.length + (c.trunk && digits[0] === "0" ? 1 : 0));
    caret.current = caretAfter(formatPhone(digits, nextCountry), Math.min(before, digits.length), isDigit);
    commit(digits, nextCountry);
  };

  const dial = `+${phoneCountries[country]!.dial}`;
  return (
    <BaseField.Root className="sui-field" invalid={invalid} disabled={disabled}>
      <div className={cx("sui-phoneinput", className)} data-size={size}>
        {label != null && <BaseField.Label className="sui-field-label">{label}</BaseField.Label>}
        <div
          className="sui-phoneinput-box"
          data-invalid={invalid ? "" : undefined}
          data-disabled={disabled ? "" : undefined}
          onMouseDown={(e) => {
            if (!(e.target as Element).closest("button, input")) e.preventDefault(), input.current?.focus();
          }}
        >
          <AddonSelect
            className="sui-phoneinput-addon"
            label="Country"
            size={size}
            disabled={disabled}
            value={country}
            onValueChange={(c) => {
              if (countryProp === undefined) setOwnCountry(c);
              onCountryChange?.(c);
              onValueChange?.(toE164(national, c), { country: c, national });
            }}
            options={allowed.map((c) => ({ value: c, short: c, label: <>{nameOf(c)}  <bdi dir="ltr">+{phoneCountries[c]!.dial}</bdi></> }))}
          />
          {/* Phone numbers and dialing codes read left to right in right-to-left pages too. */}
          <span className="sui-phoneinput-affix" aria-hidden="true" dir="ltr">
            {dial}
          </span>
          <BaseField.Control
            ref={input}
            className="sui-phoneinput-control"
            type="tel"
            dir="ltr"
            autoComplete="tel"
            inputMode="tel"
            value={draft ?? formatPhone(national, country)}
            placeholder={placeholder ?? phoneCountries[country]!.pattern.replace(/#/g, "0")}
            aria-label={ariaLabel}
            onChange={(e) =>
              onChange(e.currentTarget.value, e.currentTarget.selectionStart ?? e.currentTarget.value.length, (e.nativeEvent as InputEvent).inputType === "deleteContentBackward")
            }
          />
        </div>
        <BaseField.Description className="sui-phoneinput-status">
          {nameOf(country)}, dialing code <bdi dir="ltr">{dial}</bdi>.
        </BaseField.Description>
        {name && <input type="hidden" name={name} value={toE164(national, country)} />}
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
