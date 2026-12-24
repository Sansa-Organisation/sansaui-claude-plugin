"use client";

import { Collapsible } from "@base-ui/react/collapsible";
import { type CSSProperties, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { cx } from "./lib";
import { Button } from "./button";
import { Checkbox } from "./checkbox";
import { ChevronDownIcon } from "./icon-set";
import { useMediaQuery } from "./media-query";
import { Meter } from "./meter";
import { announce } from "./swap";

export interface ChecklistItem {
  id: string;
  label: ReactNode;
  description?: ReactNode;
  /** Initially done. */
  done?: boolean;
}

export interface ChecklistProps {
  title: ReactNode;
  items: ChecklistItem[];
  onItemChange?: (id: string, done: boolean) => void;
  /** Default true. */
  defaultOpen?: boolean;
  /** Offered as a Dismiss button once every step is done. */
  onDismiss?: () => void;
  /** Default "All done". */
  doneLabel?: ReactNode;
  /** Names the collapse button. Default "Steps". */
  toggleLabel?: string;
  className?: string;
}

/**
 * First steps with checkboxes, a progress meter, a collapse toggle and, once every step is done, a Dismiss button.
 * The surface, checkbox and meter all follow the influence.
 */
export function Checklist({ title, items, onItemChange, defaultOpen = true, onDismiss, doneLabel = "All done", toggleLabel = "Steps", className }: ChecklistProps) {
  const titleId = useId();
  const panelId = useId();
  const [done, setDone] = useState<Record<string, boolean>>(() => Object.fromEntries(items.map((i) => [i.id, !!i.done])));
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");
  const count = items.filter((i) => done[i.id]).length;
  const complete = items.length > 0 && count === items.length;
  // Said once when it happens, not when the list starts complete, and not left behind to be read again.
  const wasComplete = useRef(complete);
  useEffect(() => {
    if (complete && !wasComplete.current) announce(typeof doneLabel === "string" ? doneLabel : "All steps done");
    wasComplete.current = complete;
  }, [complete, doneLabel]);

  return (
    <Collapsible.Root
      defaultOpen={defaultOpen}
      className={cx("sui-checklist", className)}
      render={<section aria-labelledby={titleId} style={still ? ({ "--sui-checklist-motion": "0ms" } as CSSProperties) : undefined} />}
    >
      <div className="sui-checklist-header">
        <div className="sui-checklist-heading">
          <h3 className="sui-checklist-title" id={titleId}>
            {title}
          </h3>
          <Collapsible.Trigger className="sui-checklist-toggle" aria-label={toggleLabel} aria-controls={panelId}>
            <span className="sui-checklist-icon">
              <ChevronDownIcon />
            </span>
          </Collapsible.Trigger>
        </div>
        <div className="sui-checklist-progress">
          <Meter kind="progress" label="Progress" value={count} max={items.length} format={(v, m) => `${v} of ${m} done`} />
        </div>
      </div>
      <Collapsible.Panel className="sui-checklist-panel" id={panelId} hiddenUntilFound>
        <ul className="sui-checklist-list">
          {items.map((item) => (
            <li key={item.id} className="sui-checklist-item">
              <Checkbox
                checked={!!done[item.id]}
                onCheckedChange={(checked) => {
                  setDone((d) => ({ ...d, [item.id]: checked }));
                  onItemChange?.(item.id, checked);
                }}
              >
                <span className="sui-checklist-item-text" data-checked={done[item.id] ? "" : undefined}>
                  {item.label}
                </span>
              </Checkbox>
              {item.description != null && <div className="sui-checklist-item-description">{item.description}</div>}
            </li>
          ))}
        </ul>
        {complete && (
          <div className="sui-checklist-footer">
            <p className="sui-checklist-done-text">{doneLabel}</p>
            {onDismiss && (
              <Button variant="secondary" size="sm" onClick={onDismiss}>
                Dismiss
              </Button>
            )}
          </div>
        )}
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}
