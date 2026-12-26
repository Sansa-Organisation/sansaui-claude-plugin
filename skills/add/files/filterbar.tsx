"use client";

import { Menu as BaseMenu } from "@base-ui/react/menu";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { cx } from "./lib";
import { CheckIcon, ChevronDownIcon, CloseIcon } from "./icon-set";
import { useSansa } from "./provider";
import { SearchField } from "./searchfield";
import { Select } from "./select";
import { useControlled } from "./tree";

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterDef {
  key: string;
  label: string;
  options: FilterOption[];
  /** true (default): a menu of checkboxes. false: a Select with one choice. */
  multiple?: boolean;
}

export type FilterValue = Record<string, string[]>;

export interface FilterBarProps {
  filters: FilterDef[];
  value?: FilterValue;
  defaultValue?: FilterValue;
  onValueChange?: (value: FilterValue) => void;
  query?: string;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  /** Names the search field. */
  searchLabel?: string;
  searchPlaceholder?: string;
  /** How many results the filters leave; shown and announced. */
  resultCount?: number;
  /** At the end of the bar: a Select that sorts the list, or a button. */
  actions?: ReactNode;
  className?: string;
}

const ANY = "__any";
/** A row of its own when the bar is under 480 pixels, and this wide otherwise. */
const NARROW = (otherwise: string) => `min(100%, max(${otherwise}, (480px - 100%) * 999))`;
const hidden = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" } as const;

/** A search field and filter menus, with the active filters as removable tags and a Clear all. */
export function FilterBar({
  filters,
  value: valueProp,
  defaultValue = {},
  onValueChange,
  query: queryProp,
  defaultQuery = "",
  onQueryChange,
  searchLabel = "Search",
  searchPlaceholder,
  resultCount,
  actions,
  className,
}: FilterBarProps) {
  const { container } = useSansa();
  const [value, setValue] = useControlled(valueProp, defaultValue, onValueChange);
  const [query, setQuery] = useControlled(queryProp, defaultQuery, onQueryChange);
  const [announce, setAnnounce] = useState("");
  const search = useRef<HTMLDivElement>(null);
  const activeList = useRef<HTMLUListElement>(null);

  const active = filters.flatMap((f) => (value[f.key] ?? []).map((v) => ({ filter: f, option: f.options.find((o) => o.value === v) ?? { value: v, label: v } })));
  const set = (key: string, next: string[], message: string) => {
    setValue({ ...value, [key]: next });
    setAnnounce(message);
  };

  const remove = (index: number) => {
    const { filter, option } = active[index]!;
    set(filter.key, (value[filter.key] ?? []).filter((v) => v !== option.value), `Removed ${filter.label}: ${option.label}.`);
    refocus.current = index;
  };

  // After a removal renders, focus moves to the next tag's button, the previous one at the end, or the search field
  // when none are left.
  const refocus = useRef<number | null>(null);
  useEffect(() => {
    if (refocus.current === null) return;
    const buttons = activeList.current?.querySelectorAll<HTMLButtonElement>(".sui-taginput-remove");
    const next = buttons?.length ? buttons[Math.min(refocus.current, buttons.length - 1)] : null;
    refocus.current = null;
    (next ?? search.current?.querySelector("input"))?.focus();
  });

  const clearAll = () => {
    setValue(Object.fromEntries(filters.map((f) => [f.key, []])));
    setQuery("");
    setAnnounce("Cleared all filters.");
    search.current?.querySelector("input")?.focus();
  };

  const results = resultCount === undefined ? "" : `${resultCount} ${resultCount === 1 ? "result" : "results"}`;
  // With only words to search for, it says those: "No filters" beside "Clear all" would contradict it.
  const summary = active.length === 0 ? (results ? `${results} for “${query}”` : `Searching for “${query}”`) : `${active.length} ${active.length === 1 ? "filter" : "filters"}${results && `, ${results}`}`;

  return (
    <div className={cx("sui-filterbar", className)} role="group" aria-label="Filters">
      <div className="sui-filterbar-bar">
        <div ref={search} style={{ flex: `1 1 ${NARROW("200px")}`, minWidth: 0, maxWidth: NARROW("360px") }}>
          <SearchField aria-label={searchLabel} placeholder={searchPlaceholder ?? searchLabel} value={query} onValueChange={setQuery} />
        </div>
        {filters.map((f) => {
          const chosen = value[f.key] ?? [];
          if (f.multiple === false) {
            return (
              <div key={f.key} style={{ minWidth: 160 }}>
                <Select
                  aria-label={f.label}
                  items={[{ value: ANY, label: `Any ${f.label.toLowerCase()}` }, ...f.options]}
                  value={chosen[0] ?? ANY}
                  onValueChange={(v) => {
                    const option = f.options.find((o) => o.value === v);
                    set(f.key, option ? [option.value] : [], option ? `${f.label}: ${option.label}.` : `${f.label}: any.`);
                  }}
                />
              </div>
            );
          }
          return (
            <BaseMenu.Root key={f.key}>
              <BaseMenu.Trigger className="sui-filterbar-trigger" data-selected={chosen.length ? "" : undefined}>
                {f.label}
                {chosen.length > 0 && (
                  <>
                    <span className="sui-filterbar-count" aria-hidden="true">
                      {chosen.length}
                    </span>
                    <span style={hidden}>, {chosen.length} selected</span>
                  </>
                )}
                <ChevronDownIcon />
              </BaseMenu.Trigger>
              <BaseMenu.Portal container={container}>
                <BaseMenu.Positioner className="sui-menu-positioner" side="bottom" align="start" sideOffset={6} collisionPadding={8}>
                  <BaseMenu.Popup className="sui-menu">
                    {f.options.map((o) => {
                      const on = chosen.includes(o.value);
                      return (
                        <BaseMenu.CheckboxItem
                          key={o.value}
                          className="sui-menu-item"
                          checked={on}
                          closeOnClick={false}
                          onCheckedChange={(next) => set(f.key, next ? [...chosen, o.value] : chosen.filter((v) => v !== o.value), `${f.label}: ${o.label} ${next ? "added" : "removed"}.`)}
                        >
                          <span className="sui-menu-text">{o.label}</span>
                          <span className="sui-menu-check" data-selected={on ? "" : undefined} aria-hidden="true">
                            <CheckIcon />
                          </span>
                        </BaseMenu.CheckboxItem>
                      );
                    })}
                  </BaseMenu.Popup>
                </BaseMenu.Positioner>
              </BaseMenu.Portal>
            </BaseMenu.Root>
          );
        })}
        {actions != null && <div style={{ marginInlineStart: "auto", minWidth: 0 }}>{actions}</div>}
      </div>
      {(active.length > 0 || query) && (
        <div className="sui-filterbar-active">
          <span className="sui-filterbar-summary"><bdi>{summary}</bdi></span>
          {active.length > 0 && (
            <ul ref={activeList} className="sui-filterbar-active" aria-label="Active filters">
              {active.map(({ filter, option }, i) => (
                <li key={`${filter.key}:${option.value}`} className="sui-taginput-tag">
                  <span className="sui-taginput-text">
                    {filter.label}: {option.label}
                  </span>
                  <button type="button" className="sui-taginput-remove" aria-label={`Remove ${filter.label}: ${option.label}`} onClick={() => remove(i)}>
                    <CloseIcon />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="sui-filterbar-clear" onClick={clearAll}>
            Clear all
          </button>
        </div>
      )}
      <div className="sui-filterbar-live" aria-live="polite" aria-atomic="true">
        {announce && (resultCount === undefined ? announce : `${announce} ${resultCount} ${resultCount === 1 ? "result" : "results"}.`)}
      </div>
    </div>
  );
}
