"use client";

import { Accordion as BaseAccordion } from "@base-ui/react/accordion";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "./lib";
import { ChevronDownIcon } from "./icon-set";

export interface AccordionProps extends Omit<ComponentProps<typeof BaseAccordion.Root>, "className" | "children"> {
  items: { value: string; title: ReactNode; content: ReactNode; disabled?: boolean }[];
  /** "lg" is for reading pages, such as a FAQ beside 16 to 18px text. The default is sized for apps. */
  size?: "md" | "lg";
  /** The level of the titles: one below the heading above the list. Default 3. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  className?: string;
}

/** Sections that open in place. Where the chevron sits, how it turns and whether the list is boxed follow the influence. */
export function Accordion({ items, size = "md", headingLevel = 3, className, ...props }: AccordionProps) {
  const H = `h${headingLevel}` as const;
  return (
    <BaseAccordion.Root className={cx("sui-accordion", className)} data-size={size} {...props}>
      {items.map((item) => (
        <BaseAccordion.Item key={item.value} value={item.value} disabled={item.disabled} className="sui-accordion-item">
          <BaseAccordion.Header render={<H />} className="sui-accordion-header">
            <BaseAccordion.Trigger className="sui-accordion-trigger">
              <span className="sui-accordion-title">{item.title}</span>
              <span className="sui-accordion-icon">
                <ChevronDownIcon />
              </span>
            </BaseAccordion.Trigger>
          </BaseAccordion.Header>
          <BaseAccordion.Panel className="sui-accordion-panel">
            <div className="sui-accordion-content">{item.content}</div>
          </BaseAccordion.Panel>
        </BaseAccordion.Item>
      ))}
    </BaseAccordion.Root>
  );
}
