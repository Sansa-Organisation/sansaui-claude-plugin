"use client";

import { Collapsible } from "@base-ui/react/collapsible";
import { type CSSProperties, type ReactNode, type RefObject, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useNow } from "./agentparts-shared";
import { cx } from "./lib";
import { useMediaQuery } from "./media-query";
import { formatDuration } from "./duration";
import { ChevronDownIcon } from "./icon-set";
import { JsonViewer } from "./jsonviewer";
import { type StepState, StepStatus, stepStateLabel } from "./stepstatus";

export { formatDuration };

export interface ToolCallProps {
  /** The tool's name, shown in monospace, e.g. "search_docs". */
  name: string;
  status: StepState;
  /** One line after the name, such as the query. Cut with an ellipsis while the call is closed, and whole once it is open. */
  summary?: ReactNode;
  /** The arguments the call was made with, shown in a JSON viewer. */
  args?: unknown;
  /** What it returned: objects and arrays in a JSON viewer, a string as text. */
  result?: unknown;
  /** Your own view of the result, instead of `result`. */
  resultView?: ReactNode;
  /** Why it failed, in words. */
  error?: ReactNode;
  /** How long it took, in milliseconds. */
  durationMs?: number;
  /** When it started, as an ISO time. While the call is running, the header counts up from here. */
  startedAt?: string;
  /** Buttons at the foot of the panel, such as Try again after a failure, or Approve while it waits. */
  actions?: ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The heading level of the header. Default 4, under a step's heading. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  className?: string;
}

const srOnly: CSSProperties = { position: "absolute", width: 1, height: 1, margin: -1, padding: 0, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap", border: 0 };

/** Below this width of its own the summary goes under the name, so neither has to be cut. */
const NARROW = 420;
/** Starts the second line under the name: past the status, and past the chevron where that comes first. */
const under: CSSProperties = { marginInlineStart: "calc((16px + var(--sui-toolcall-gap)) * (1.5 - var(--sui-toolcall-icon-order) / 2))" };

/** The word beside the time. A finished call needs none: its time says it is done. */
const stateWord: Partial<Record<StepState, string>> = { queued: "Queued", running: "Running", waiting: "Waiting", failed: "Failed", stopped: "Stopped" };
const stateColor: Partial<Record<StepState, string>> = { failed: "var(--sui-toolcall-error-fg)", waiting: "var(--sui-warning-text)" };

/** What an empty panel says, so opening it always explains something. */
const nothingYet: Partial<Record<StepState, string>> = {
  queued: "Not started yet.",
  running: "Waiting for the result…",
  waiting: "Waiting for your approval.",
  stopped: "Stopped before it returned.",
};

/** The buttons under the panel. They often vanish when pressed (approved, running again), so focus goes back to the header. */
function Actions({ header, children }: { header: RefObject<HTMLButtonElement | null>; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current, back = header.current;
    // Runs before the buttons leave the page, while the pressed one still has focus.
    return () => {
      if (el?.contains(document.activeElement)) back?.focus({ preventScroll: true });
    };
  }, [header]);
  return (
    <div ref={ref} className="sui-toolcall-actions">
      {children}
    </div>
  );
}

/**
 * One tool call: a header with the status, the tool's name, a summary and the duration, which opens to show the
 * arguments, the result and any error. The header is a disclosure button inside a heading.
 */
export function ToolCall({ name, status, summary, args, result, resultView, error, durationMs, startedAt, actions, defaultOpen, open, onOpenChange, headingLevel = 4, className }: ToolCallProps) {
  const panelId = useId();
  const H = `h${headingLevel}` as const;
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const [narrow, setNarrow] = useState(false);
  const header = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!root || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setNarrow(e!.contentRect.width < NARROW));
    ro.observe(root);
    return () => ro.disconnect();
  }, [root]);
  const counting = status === "running" && startedAt !== undefined && durationMs == null;
  const now = useNow(counting);
  const ms = durationMs ?? (counting ? Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000) * 1000) : null);
  // The first second of a running call would read "0 ms".
  const time = ms != null && !(counting && ms < 1000) ? formatDuration(ms) : null;
  const word = stateWord[status];
  // In a narrow place the name has the first line to itself, with the time and the summary on a second one under it.
  const folded = narrow && summary != null;
  const hasResult = resultView != null || result !== undefined;
  return (
    <Collapsible.Root
      ref={setRoot}
      className={cx("sui-toolcall", className)}
      defaultOpen={defaultOpen}
      open={open}
      onOpenChange={onOpenChange ? (next) => onOpenChange(next) : undefined}
      render={<div style={still ? ({ "--sui-toolcall-motion": "0ms" } as CSSProperties) : undefined} />}
    >
      <H className="sui-toolcall-heading">
        <Collapsible.Trigger ref={header} className="sui-toolcall-trigger" aria-controls={panelId} style={narrow ? { flexWrap: "wrap", rowGap: 2 } : undefined}>
          <StepStatus className="sui-toolcall-status" status={status} aria-hidden="true" />
          <span className="sui-toolcall-name" style={narrow ? { flex: folded ? "1 1 calc(100% - 2 * (16px + var(--sui-toolcall-gap)))" : "1 1 0", maxWidth: "none", whiteSpace: "normal" } : undefined}>
            {name}
          </span>
          <span style={srOnly}>, {stepStateLabel[status].toLowerCase()}</span>
          {summary != null && (
            <span
              className="sui-toolcall-summary"
              style={narrow ? { order: 3, ...(word || time ? null : under) } : undefined}
            >
              <span style={srOnly}>, </span>
              {summary}
            </span>
          )}
          {(word || time) && (
            <span className="sui-toolcall-duration" style={folded ? { order: 2, ...under } : undefined} suppressHydrationWarning>
              {word && (
                <span aria-hidden="true" style={{ color: stateColor[status] }}>
                  {word}
                </span>
              )}
              {time && (
                <span aria-hidden="true" suppressHydrationWarning>
                  {word ? " " : ""}
                  <bdi>{time.short}</bdi>
                </span>
              )}
              {/* A running count is not read out: it would change the button's name every second. */}
              {time && !counting && <span style={srOnly}>, {time.long}</span>}
            </span>
          )}
          <span className="sui-toolcall-icon" aria-hidden="true">
            <ChevronDownIcon />
          </span>
        </Collapsible.Trigger>
      </H>
      <Collapsible.Panel className="sui-toolcall-panel" id={panelId} hiddenUntilFound>
        <div className="sui-toolcall-content">
          {args !== undefined && (
            <section className="sui-toolcall-section" aria-label={`Arguments of ${name}`}>
              <p className="sui-toolcall-label" aria-hidden="true">
                Arguments
              </p>
              <JsonViewer value={args} aria-label={`Arguments of ${name}`} />
            </section>
          )}
          {hasResult && (
            <section className="sui-toolcall-section" aria-label={`Result of ${name}`}>
              <p className="sui-toolcall-label" aria-hidden="true">
                Result
              </p>
              {resultView ??
                (typeof result === "string" ? (
                  // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling region must take focus so keyboard users can scroll it
                  <pre className="sui-toolcall-text" tabIndex={0} aria-label={`Result of ${name}`}>
                    {result}
                  </pre>
                ) : (
                  <JsonViewer value={result} aria-label={`Result of ${name}`} />
                ))}
            </section>
          )}
          {error != null && (
            <section className="sui-toolcall-section" aria-label={`Error from ${name}`}>
              <p className="sui-toolcall-label" aria-hidden="true">
                Error
              </p>
              <p className="sui-toolcall-error">{error}</p>
            </section>
          )}
          {!hasResult && error == null && nothingYet[status] && <p className="sui-toolcall-label">{nothingYet[status]}</p>}
          {actions != null && <Actions header={header}>{actions}</Actions>}
        </div>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}
