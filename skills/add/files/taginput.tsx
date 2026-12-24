"use client";

import { Field as BaseField } from "@base-ui/react/field";
import { type KeyboardEvent, type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { cx } from "./lib";
import { CloseIcon } from "./icon-set";

export interface TagInputProps {
  label?: ReactNode;
  description?: ReactNode;
  /** Shown when invalid. */
  error?: ReactNode;
  invalid?: boolean;
  disabled?: boolean;
  value?: string[];
  defaultValue?: string[];
  /** Runs with the whole list after every change. */
  onValueChange?: (tags: string[]) => void;
  /** Return false to keep a tag out; its text stays in the input. */
  validate?: (tag: string, tags: string[]) => boolean;
  /** Most tags allowed. */
  max?: number;
  placeholder?: string;
  name?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  /** Names the list of tags for screen readers (default Tags). */
  listLabel?: string;
  /** Also split on spaces, typed or pasted, for values that never contain one, such as email addresses. Default false. */
  splitOnSpace?: boolean;
  "aria-label"?: string;
}

/** Splits pasted or typed text on commas and new lines, and on spaces too when tags can't contain them. */
const splitter = (spaces: boolean) => (spaces ? /[,\s]+/ : /[,\n]/);
const split = (text: string, spaces: boolean) => text.split(splitter(spaces)).map((t) => t.trim()).filter(Boolean);

/**
 * Short values as tags in the influence's own field box. Enter, a comma or leaving the field adds what was typed; a tag
 * that `validate` or `max` keeps out stays in the field as text.
 */
export function TagInput({
  label,
  description,
  error,
  invalid,
  disabled,
  value: valueProp,
  defaultValue = [],
  onValueChange,
  validate,
  max,
  placeholder,
  name,
  size = "md",
  className,
  listLabel = "Tags",
  splitOnSpace = false,
  "aria-label": ariaLabel,
}: TagInputProps) {
  // What's left after adding (tags that failed validation) goes back in the field, joined the way it was typed.
  const rest = (left: string[]) => left.join(splitOnSpace ? " " : ", ");
  const [own, setOwn] = useState(defaultValue);
  const tags = valueProp ?? own;
  const [text, setText] = useState("");
  const [said, setSaid] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const refocus = useRef<number | null>(null);

  const setTags = (next: string[]) => {
    if (valueProp === undefined) setOwn(next);
    onValueChange?.(next);
  };
  const buttons = () => Array.from(list.current?.querySelectorAll<HTMLButtonElement>(".sui-taginput-remove") ?? []);

  /** Adds what it can; returns the pieces it kept out. */
  const add = (pieces: string[]) => {
    const next = [...tags];
    const added: string[] = [];
    const left: string[] = [];
    for (const tag of pieces) {
      if (next.some((t) => t.toLowerCase() === tag.toLowerCase())) continue;
      if ((max != null && next.length >= max) || (validate && !validate(tag, next))) {
        left.push(tag);
        continue;
      }
      next.push(tag), added.push(tag);
    }
    if (added.length) setTags(next);
    setSaid(added.length ? `Added ${added.join(", ")}` : pieces.length && !left.length ? `${pieces.join(", ")} already added` : "");
    return left;
  };

  const remove = (index: number, focus: "previous" | "input") => {
    const tag = tags[index]!;
    setTags(tags.filter((_, i) => i !== index));
    setSaid(`Removed ${tag}`);
    // Focus stays near what was removed: the tag before it, or the input. Applied once the list has re-rendered.
    refocus.current = focus === "previous" ? Math.max(0, index - 1) : -1;
  };
  useLayoutEffect(() => {
    const target = refocus.current;
    if (target === null) return;
    refocus.current = null;
    const all = buttons();
    if (target >= 0 && all[target]) all[target].focus();
    else input.current?.focus();
  }, [tags]);

  const onInputKey = (e: KeyboardEvent<HTMLInputElement>) => {
    const el = e.currentTarget;
    const atStart = el.selectionStart === 0 && el.selectionEnd === 0;
    const separator = e.key === "," || (splitOnSpace && e.key === " ");
    if ((e.key === "Enter" || separator) && text.trim()) {
      e.preventDefault();
      setText(rest(add(split(text, splitOnSpace))));
    } else if (separator) {
      e.preventDefault();
    } else if (e.key === "Backspace" && atStart && tags.length) {
      e.preventDefault();
      remove(tags.length - 1, "input");
    } else if (e.key === "ArrowLeft" && atStart && tags.length) {
      e.preventDefault();
      buttons().at(-1)?.focus();
    }
  };

  const onTagKey = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const all = buttons();
    if (e.key === "ArrowLeft") e.preventDefault(), all[Math.max(0, index - 1)]?.focus();
    else if (e.key === "ArrowRight") e.preventDefault(), index + 1 < all.length ? all[index + 1]!.focus() : input.current?.focus();
    else if (e.key === "Home") e.preventDefault(), all[0]?.focus();
    else if (e.key === "End" || e.key === "Escape") e.preventDefault(), input.current?.focus();
    else if (e.key === "Backspace") e.preventDefault(), remove(index, index === 0 ? "input" : "previous");
    else if (e.key === "Delete") e.preventDefault(), remove(index, index === tags.length - 1 ? "input" : "previous");
  };

  return (
    <BaseField.Root className="sui-field" invalid={invalid} disabled={disabled}>
      <div className={cx("sui-taginput", className)} data-size={size}>
        {label != null && <BaseField.Label className="sui-field-label">{label}</BaseField.Label>}
        <div
          className="sui-taginput-box"
          data-invalid={invalid ? "" : undefined}
          data-disabled={disabled ? "" : undefined}
          onMouseDown={(e) => {
            if (!(e.target as Element).closest("button, input")) e.preventDefault(), input.current?.focus();
          }}
        >
          {tags.length > 0 && (
            <ul ref={list} className="sui-taginput-list" aria-label={listLabel}>
              {tags.map((tag, i) => (
                <li key={tag} className="sui-taginput-tag">
                  <span className="sui-taginput-text">{tag}</span>
                  {!disabled && (
                    <button type="button" tabIndex={-1} className="sui-taginput-remove" aria-label={`Remove ${tag}`} onClick={() => remove(i, "input")} onKeyDown={(e) => onTagKey(e, i)}>
                      <CloseIcon />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          <BaseField.Control
            ref={input}
            className="sui-taginput-control"
            value={text}
            onValueChange={(v) => {
              // A separator that arrives as text (phone keyboards, dictation, autofill) adds the finished tags too;
              // the part after the last separator stays in the field.
              const parts = v.split(splitter(splitOnSpace));
              if (parts.length < 2) return setText(v);
              const typing = parts.pop() ?? "";
              const left = add(parts.map((t) => t.trim()).filter(Boolean));
              setText(rest([...left, typing].filter(Boolean)));
            }}
            onKeyDown={onInputKey}
            onBlur={(e) => {
              // Leaving the field finishes the tag, so pressing Send right after typing includes it. Switching to
              // another window is not leaving: the field is still the focused one there.
              if (!text.trim() || document.activeElement === e.currentTarget) return;
              setText(rest(add(split(text, splitOnSpace))));
            }}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData("text");
              if (!splitter(splitOnSpace).test(pasted)) return;
              e.preventDefault();
              setText(rest(add(split(text + pasted, splitOnSpace))));
            }}
            placeholder={tags.length ? undefined : placeholder}
            aria-label={ariaLabel}
            autoComplete="off"
          />
        </div>
        <BaseField.Description className="sui-taginput-status">{splitOnSpace ? "Enter, comma, space or leaving the field adds a tag." : "Enter, comma or leaving the field adds a tag."} Backspace removes the last one; Left arrow moves to the tags.</BaseField.Description>
        <span className="sui-taginput-status" role="status">
          {said}
        </span>
        {name && tags.map((tag) => <input key={tag} type="hidden" name={name} value={tag} />)}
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
