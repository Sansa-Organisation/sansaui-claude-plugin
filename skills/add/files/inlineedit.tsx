"use client";

import { type ChangeEvent, type ElementType, type KeyboardEvent, useLayoutEffect, useRef, useState } from "react";
import { EditIcon } from "./icon-set";

export interface InlineEditProps {
  value?: string;
  defaultValue?: string;
  /** Called on save. */
  onValueChange?: (value: string) => void;
  /** Names what is edited: the button reads "Edit <label>". */
  "aria-label": string;
  /** Shown when empty. */
  placeholder?: string;
  /** Return false to keep editing (an empty name, say). */
  validate?: (value: string) => boolean;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  /** Long text runs onto more lines, at rest and while editing, instead of ending in an ellipsis. It is still one piece of text: Enter saves. */
  wrap?: boolean;
  /** The element that holds the text at rest, for headings: "h2". The button sits inside it. */
  as?: ElementType;
  className?: string;
}

const pencil = <EditIcon className="sui-inlineedit-icon" />;

/** Text that becomes a field on Enter or click; Enter saves, Escape cancels, and focus returns to the text. */
export function InlineEdit({ value: valueProp, defaultValue = "", onValueChange, "aria-label": label, placeholder = "Empty", validate, size = "md", disabled, wrap, as: Tag = "div", className }: InlineEditProps) {
  const [own, setOwn] = useState(defaultValue);
  const value = valueProp ?? own;
  const [draft, setDraft] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const button = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const refocus = useRef(false);
  const editing = draft !== null;

  useLayoutEffect(() => {
    if (editing) field.current?.focus(), field.current?.select();
    else if (refocus.current) (refocus.current = false), button.current?.focus();
  }, [editing]);

  // A wrapping field is as tall as its lines.
  useLayoutEffect(() => {
    const el = field.current;
    if (!wrap || !el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [wrap, draft]);

  const finish = (save: boolean, focusBack: boolean) => {
    if (draft === null) return;
    if (save && draft !== value) {
      if (validate && !validate(draft)) {
        setSaid(`${label} not saved`);
        // Enter keeps editing to fix it; leaving the field never traps focus, so it drops the change.
        if (focusBack) return;
        return setDraft(null);
      }
      if (valueProp === undefined) setOwn(draft);
      onValueChange?.(draft);
      setSaid(`${label} saved`);
    } else if (!save) setSaid("Edit cancelled");
    refocus.current = focusBack;
    setDraft(null);
  };

  const edit = {
    ref: field,
    "data-size": size,
    value: draft ?? "",
    "aria-label": label,
    // Pasted line breaks become spaces, as they do in a one-line field.
    onChange: (e: ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => setDraft(e.target.value.replace(/\s*\n\s*/g, " ")),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Enter") e.preventDefault(), finish(true, true);
      if (e.key === "Escape") e.preventDefault(), e.stopPropagation(), finish(false, true);
    },
    onBlur: () => finish(true, false),
  };

  return (
    <Tag className={className} style={{ margin: 0 }}>
      {editing ? (
        wrap ? (
          <textarea className="sui-input sui-inlineedit-field sui-inlineedit-area" rows={1} {...edit} />
        ) : (
          <input className="sui-input sui-inlineedit-field" {...edit} />
        )
      ) : (
        <button
          ref={button}
          type="button"
          className="sui-inlineedit"
          data-size={size}
          data-wrap={wrap || undefined}
          disabled={disabled}
          // The name includes the text shown, so voice control users can say what they see (WCAG 2.5.3).
          aria-label={`Edit ${label}: ${value || placeholder}`}
          onClick={() => setDraft(value)}
        >
          <span className="sui-inlineedit-text" data-placeholder={value ? undefined : ""}>
            {value || placeholder}
          </span>
          {pencil}
        </button>
      )}
      <span className="sui-inlineedit-status" role="status">
        {said}
      </span>
    </Tag>
  );
}
