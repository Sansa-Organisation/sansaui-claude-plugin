"use client";

import { type ReactNode, useMemo, useState } from "react";
import { cx } from "./lib";
import { useCopy } from "./codeblock";
import { type TreeNode, TreeView } from "./tree";

export interface JsonViewerProps {
  value: unknown;
  /** Levels open at first: 0 shows only the top-level keys, 1 (default) opens them too. */
  defaultExpandDepth?: number;
  "aria-label"?: string;
  /** The selected value's path changed. */
  onSelectPath?: (path: string) => void;
  className?: string;
}

/** JSONPath for a child: $.name for plain names, $["odd name"] otherwise, $[0] for array items. */
export const childPath = (parent: string, key: string | number) =>
  typeof key === "number" ? `${parent}[${key}]` : /^[A-Za-z_$][\w$]*$/.test(key) ? `${parent}.${key}` : `${parent}[${JSON.stringify(key)}]`;

const kindOf = (v: unknown) => (v === null ? "null" : Array.isArray(v) ? "array" : typeof v);

function preview(v: unknown): ReactNode {
  switch (kindOf(v)) {
    case "string":
      return <span className="sui-jsonviewer-string">{JSON.stringify(v)}</span>;
    case "number":
    case "bigint":
      return <span className="sui-jsonviewer-number">{String(v)}</span>;
    case "boolean":
      return <span className="sui-jsonviewer-boolean">{String(v)}</span>;
    case "null":
      return <span className="sui-jsonviewer-null">null</span>;
    case "array":
      return <span className="sui-jsonviewer-summary">{`[${(v as unknown[]).length}]`}</span>;
    case "object":
      return <span className="sui-jsonviewer-summary">{`{${Object.keys(v as object).length}}`}</span>;
    default:
      return <span className="sui-jsonviewer-summary">{String(v)}</span>;
  }
}

const some = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** How a row reads aloud: "name: Ada", "items: 3 items, array". It opens with what the row shows, so saying that to voice control finds it. */
function spoken(key: string, v: unknown) {
  const k = kindOf(v);
  if (k === "array") return `${key}: ${some((v as unknown[]).length, "item")}, array`;
  if (k === "object") return `${key}: ${some(Object.keys(v as object).length, "key")}, object`;
  return `${key}: ${k === "string" ? (v as string) : String(v)}`;
}

function build(v: unknown, path: string, key: string | number, depth: number, open: string[], openDepth: number): TreeNode {
  const k = kindOf(v);
  const entries: [string | number, unknown][] = k === "array" ? (v as unknown[]).map((x, i) => [i, x]) : k === "object" ? Object.entries(v as object) : [];
  if (entries.length && depth <= openDepth) open.push(path);
  const name = String(key);
  return {
    id: path,
    textValue: name,
    ariaLabel: spoken(name, v),
    label: (
      <span className="sui-jsonviewer-entry">
        <span className="sui-jsonviewer-key">{typeof key === "number" ? key : JSON.stringify(key)}</span>
        <span className="sui-jsonviewer-punctuation">: </span>
        {preview(v)}
      </span>
    ),
    children: entries.length ? entries.map(([ck, cv]) => build(cv, childPath(path, ck), ck, depth + 1, open, openDepth)) : undefined,
  };
}

/** A JSON value as a tree: open and close objects and arrays, see types by color, copy the path to any value. */
export function JsonViewer({ value, defaultExpandDepth = 1, "aria-label": label = "JSON", onSelectPath, className }: JsonViewerProps) {
  const { items, open } = useMemo(() => {
    const open: string[] = [];
    const k = kindOf(value);
    const entries: [string | number, unknown][] = k === "array" ? (value as unknown[]).map((x, i) => [i, x]) : k === "object" ? Object.entries(value as object) : [["value", value]];
    return { items: entries.map(([key, v]) => build(v, k === "array" || k === "object" ? childPath("$", key) : "$", key, 1, open, defaultExpandDepth)), open };
  }, [value, defaultExpandDepth]);
  const [selected, setSelected] = useState<string[]>([]);
  const path = selected[0] ?? "$";
  const { done, copy, Icon } = useCopy();
  return (
    // JSON is code: it reads left to right in right-to-left pages too.
    <div className={cx("sui-jsonviewer", className)} dir="ltr">
      <TreeView
        aria-label={label}
        items={items}
        defaultExpanded={open}
        selected={selected}
        onSelectedChange={(ids) => (setSelected(ids), ids[0] && onSelectPath?.(ids[0]))}
      />
      {/* Nothing is chosen at first, and a bar holding only "$" would say nothing. */}
      {selected[0] && <div className="sui-jsonviewer-pathbar">
        <code className="sui-jsonviewer-path" aria-label={`Path ${path}`}>
          {path}
        </code>
        <button type="button" className="sui-codeblock-copy sui-jsonviewer-copy" aria-label="Copy path" data-selected={done ? "" : undefined} onClick={() => copy(path)}>
          <Icon />
        </button>
        <span className="sui-codeblock-live" aria-live="polite">
          {done ? "Copied" : ""}
        </span>
      </div>}
    </div>
  );
}
