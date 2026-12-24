"use client";

import { type CSSProperties, useMemo } from "react";
import { cx } from "./lib";

export interface DiffViewProps {
  /** A unified diff: lines starting with "+", "-", a space, or "@@" for a hunk header. File headers (---, +++) are skipped. */
  diff: string;
  /** Shown in the header and naming the region. */
  filename?: string;
  /** Old and new line numbers. Default true. */
  lineNumbers?: boolean;
  "aria-label"?: string;
  className?: string;
}

interface Line {
  kind: "context" | "add" | "remove" | "hunk";
  text: string;
  old?: number;
  new?: number;
}

const srOnly: CSSProperties = { position: "absolute", width: 1, height: 1, margin: -1, padding: 0, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap", border: 0 };

/** Splits a unified diff into lines with their kind and old and new numbers. */
export function parseDiff(diff: string): Line[] {
  const out: Line[] = [];
  let a = 1;
  let b = 1;
  for (const raw of diff.replace(/\n$/, "").split("\n")) {
    if (raw.startsWith("--- ") || raw.startsWith("+++ ")) continue;
    if (raw.startsWith("@@")) {
      const m = /@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(raw);
      if (m) (a = Number(m[1])), (b = Number(m[2]));
      out.push({ kind: "hunk", text: raw });
    } else if (raw.startsWith("+")) out.push({ kind: "add", text: raw.slice(1), new: b++ });
    else if (raw.startsWith("-")) out.push({ kind: "remove", text: raw.slice(1), old: a++ });
    else out.push({ kind: "context", text: raw.startsWith(" ") ? raw.slice(1) : raw, old: a++, new: b++ });
  }
  return out;
}

const lineClass = { context: "", add: "sui-diffview-line-add", remove: "sui-diffview-line-remove", hunk: "sui-diffview-line-hunk" };
const sign = { context: " ", add: "+", remove: "−", hunk: "" };
const spoken = { context: "", add: "Added: ", remove: "Removed: ", hunk: "" };

/** A unified diff: added and removed lines marked by sign, tint and hidden words, with old and new line numbers. */
export function DiffView({ diff, filename, lineNumbers = true, "aria-label": ariaLabel, className }: DiffViewProps) {
  const lines = useMemo(() => parseDiff(diff), [diff]);
  const added = lines.filter((l) => l.kind === "add").length;
  const removed = lines.filter((l) => l.kind === "remove").length;
  const name = ariaLabel ?? (filename ? `Changes to ${filename}` : "Changes");
  return (
    <div className={cx("sui-diffview", className)}>
      <div className="sui-diffview-header">
        <span className="sui-diffview-filename">{filename ?? "Changes"}</span>
        <span className="sui-diffview-counts" dir="ltr">
          <span className="sui-diffview-added">
            <span aria-hidden="true">+{added}</span>
            <span style={srOnly}>{added} added</span>
          </span>
          <span className="sui-diffview-removed">
            <span aria-hidden="true">−{removed}</span>
            <span style={srOnly}>, {removed} removed</span>
          </span>
        </span>
      </div>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a long diff may need keyboard scrolling inside its container */}
      <div className="sui-diffview-body" dir="ltr" role="region" aria-label={name} tabIndex={0}>
        {lines.map((l, i) => (
          <div key={i} className={cx("sui-diffview-line", lineClass[l.kind])}>
            {lineNumbers && l.kind !== "hunk" && (
              <>
                <span className="sui-diffview-number" aria-hidden="true">
                  {l.old ?? ""}
                </span>
                <span className="sui-diffview-number" aria-hidden="true">
                  {l.new ?? ""}
                </span>
              </>
            )}
            {l.kind !== "hunk" && (
              <span className="sui-diffview-sign" aria-hidden="true">
                {sign[l.kind]}
              </span>
            )}
            <span className="sui-diffview-code">
              {spoken[l.kind] && <span style={srOnly}>{spoken[l.kind]}</span>}
              {l.text || "\u200b"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
