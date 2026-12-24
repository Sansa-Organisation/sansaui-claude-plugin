"use client";

import { Field as BaseField } from "@base-ui/react/field";
import { type ReactNode, type TextareaHTMLAttributes, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { cx } from "./lib";
import { useSansa } from "./provider";

export interface TextareaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "defaultValue" | "onChange" | "rows" | "size" | "className"> {
  label?: ReactNode;
  description?: ReactNode;
  /** Shown when invalid. */
  error?: ReactNode;
  invalid?: boolean;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Rows shown when empty. */
  minRows?: number;
  /** Rows before it scrolls. */
  maxRows?: number;
  /** Shows a count and stops typing at the limit. */
  maxLength?: number;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/** When this few characters are left, screen readers hear how many. */
const nearLimit = (max: number) => Math.max(10, Math.ceil(max * 0.1));

/** Several lines of text that grow with their content, in the influence's own field box. */
export function Textarea({
  label,
  description,
  error,
  invalid,
  disabled,
  value: valueProp,
  defaultValue = "",
  onValueChange,
  minRows = 3,
  maxRows = 8,
  maxLength,
  size = "md",
  className,
  ...rest
}: TextareaProps) {
  const { influence, platform } = useSansa();
  const ref = useRef<HTMLTextAreaElement>(null);
  const [own, setOwn] = useState(defaultValue);
  const value = valueProp ?? own;
  const setValue = (next: string) => {
    if (valueProp === undefined) setOwn(next);
    onValueChange?.(next);
  };

  // Height follows the content between minRows and maxRows; past that the text scrolls.
  const fit = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    const cs = getComputedStyle(el);
    const line = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
    const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const max = line * Math.max(maxRows, minRows) + pad;
    const height = Math.min(Math.max(el.scrollHeight, line * minRows + pad), max);
    el.style.height = `${height}px`;
    el.style.overflowY = el.scrollHeight > max + 1 ? "auto" : "hidden";
  }, [minRows, maxRows]);
  useLayoutEffect(fit, [fit, value, influence, platform, size]);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth !== width) (width = el.clientWidth), fit();
    });
    observer.observe(el);
    document.fonts?.ready.then(fit);
    return () => observer.disconnect();
  }, [fit]);

  // The remaining count is announced once typing pauses, and only near the limit.
  const left = maxLength != null ? maxLength - value.length : null;
  const [announce, setAnnounce] = useState("");
  useEffect(() => {
    if (left == null || maxLength == null) return;
    const t = setTimeout(() => setAnnounce(left <= nearLimit(maxLength) ? `${left} ${left === 1 ? "character" : "characters"} left` : ""), 500);
    return () => clearTimeout(t);
  }, [left, maxLength]);

  const count = maxLength != null ? `${value.length}/${maxLength}` : null;

  return (
    <BaseField.Root className={cx("sui-textarea", className)} data-size={size} invalid={invalid} disabled={disabled}>
      {label != null && <BaseField.Label className="sui-field-label sui-textarea-label">{label}</BaseField.Label>}
      {count && (
        <span className="sui-textarea-counter-top" aria-hidden="true">
          {count}
        </span>
      )}
      <div
        className="sui-textarea-box"
        data-invalid={invalid ? "" : undefined}
        data-disabled={disabled ? "" : undefined}
        onMouseDown={(e) => {
          // A press on the padding around the lines puts the caret in the text, as it would on the lines.
          if (e.target === e.currentTarget) e.preventDefault(), ref.current?.focus();
        }}
      >
        <BaseField.Control
          render={<textarea ref={ref} rows={minRows} maxLength={maxLength} {...rest} />}
          className="sui-textarea-control"
          value={value}
          onValueChange={(v) => setValue(v)}
        />
      </div>
      {(description != null || error != null) && (
        <div className="sui-textarea-help">
          {description != null && <BaseField.Description className="sui-field-description">{description}</BaseField.Description>}
          {error != null && (
            <BaseField.Error className="sui-field-error" match={invalid ? true : undefined}>
              {error}
            </BaseField.Error>
          )}
        </div>
      )}
      {count && (
        <span className="sui-textarea-counter-bottom" aria-hidden="true">
          {count}
        </span>
      )}
      {maxLength != null && (
        <BaseField.Description className="sui-textarea-status">
          Up to {maxLength} characters.
        </BaseField.Description>
      )}
      {maxLength != null && (
        <span className="sui-textarea-status" role="status">
          {announce}
        </span>
      )}
    </BaseField.Root>
  );
}
