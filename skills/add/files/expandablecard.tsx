"use client";

import { Collapsible } from "@base-ui/react/collapsible";
import { type CSSProperties, type ReactNode, useId } from "react";
import { cx } from "./lib";
import { ChevronDownIcon } from "./icon-set";
import { useMediaQuery } from "./media-query";

export interface ExpandableCardProps {
  title: ReactNode;
  /** A line under the title. */
  description?: ReactNode;
  /** Always shown under the header. */
  summary?: ReactNode;
  /** Shown when the card is expanded. */
  children: ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The heading level of the header. Default 3. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  className?: string;
}

/**
 * A card that opens in place. The header is a button inside a heading with aria-expanded (the disclosure pattern);
 * the height motion follows the influence and stays still under reduced motion.
 */
export function ExpandableCard({ title, description, summary, children, defaultOpen, open, onOpenChange, headingLevel = 3, className }: ExpandableCardProps) {
  const titleId = useId();
  const panelId = useId();
  const H = `h${headingLevel}` as const;
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");
  return (
    <Collapsible.Root
      className={cx("sui-expandablecard", className)}
      defaultOpen={defaultOpen}
      open={open}
      onOpenChange={onOpenChange ? (next) => onOpenChange(next) : undefined}
      // Under reduced motion the card opens at once: the motion variable drives the height, chevron and hover.
      render={<section aria-labelledby={titleId} style={still ? ({ "--sui-expandablecard-motion": "0ms" } as CSSProperties) : undefined} />}
    >
      <H className="sui-expandablecard-heading">
        <Collapsible.Trigger className="sui-expandablecard-trigger" aria-controls={panelId}>
          <span className="sui-expandablecard-text">
            <span className="sui-expandablecard-title" id={titleId}>
              {title}
            </span>
            {description != null && <span className="sui-expandablecard-description">{description}</span>}
          </span>
          <span className="sui-expandablecard-icon">
            <ChevronDownIcon />
          </span>
        </Collapsible.Trigger>
      </H>
      {summary != null && <div className="sui-expandablecard-summary">{summary}</div>}
      {/* Kept in the DOM (hidden until found), so page search can open it and aria-controls always points at it. */}
      <Collapsible.Panel className="sui-expandablecard-panel" id={panelId} hiddenUntilFound>
        <div className="sui-expandablecard-content">{children}</div>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}
