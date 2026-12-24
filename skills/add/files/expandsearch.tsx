"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { cx } from "./lib";
import { SearchIcon } from "./icon-set";
import { SearchField } from "./searchfield";

export interface ExpandingSearchProps {
  /** Names the button and the field. */
  "aria-label"?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Enter in the field. */
  onSearch?: (value: string) => void;
  expanded?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  placeholder?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A search button that expands into the search field, and collapses when the field is empty and loses focus. */
export function ExpandingSearch({
  "aria-label": label = "Search",
  value: valueProp,
  defaultValue = "",
  onValueChange,
  onSearch,
  expanded: expandedProp,
  defaultExpanded = false,
  onExpandedChange,
  placeholder,
  size = "md",
  className,
}: ExpandingSearchProps) {
  const [ownValue, setOwnValue] = useState(defaultValue);
  const value = valueProp ?? ownValue;
  const [ownExpanded, setOwnExpanded] = useState(defaultExpanded || !!defaultValue);
  const expanded = expandedProp ?? ownExpanded;
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const focusNext = useRef<"field" | "trigger" | null>(null);

  const setExpanded = (next: boolean, focus: "field" | "trigger" | null) => {
    focusNext.current = focus;
    if (expandedProp === undefined) setOwnExpanded(next);
    onExpandedChange?.(next);
  };
  useLayoutEffect(() => {
    if (focusNext.current === "field") root.current?.querySelector("input")?.focus();
    if (focusNext.current === "trigger") trigger.current?.focus();
    focusNext.current = null;
  }, [expanded]);

  return (
    <div ref={root} className={cx("sui-expandsearch", className)} data-expanded={expanded ? "" : undefined} style={reduced() ? { transition: "none" } : undefined}>
      {expanded ? (
        <SearchField
          aria-label={label}
          placeholder={placeholder ?? label}
          size={size}
          value={value}
          onValueChange={(v) => {
            if (valueProp === undefined) setOwnValue(v);
            onValueChange?.(v);
          }}
          onSearch={onSearch}
          onKeyDown={(e) => {
            if (e.key === "Escape" && !value) e.preventDefault(), e.stopPropagation(), setExpanded(false, "trigger");
          }}
          onBlur={(e) => {
            if (!value && !root.current?.contains(e.relatedTarget as Node | null)) setExpanded(false, null);
          }}
        />
      ) : (
        <button ref={trigger} type="button" className="sui-expandsearch-trigger" aria-label={label} aria-expanded="false" onClick={() => setExpanded(true, "field")}>
          <SearchIcon />
        </button>
      )}
    </div>
  );
}
