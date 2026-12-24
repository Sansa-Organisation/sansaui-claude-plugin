"use client";

import { type ComponentProps, type ReactNode, useState } from "react";
import { cx } from "./lib";
import { Select } from "./select";
import { ChevronLeftIcon, ChevronRightIcon } from "./icon-set";

/** The pages to show: the first, the last, the current one with `siblings` on each side, and gaps (null) between. */
export function pageRange(page: number, count: number, siblings = 1): (number | null)[] {
  // First + last + current + siblings on each side + two gaps; below that every page fits.
  if (count <= 5 + siblings * 2) return Array.from({ length: count }, (_, i) => i + 1);
  const start = Math.max(2, Math.min(page - siblings, count - 2 - siblings * 2));
  const end = Math.min(count - 1, Math.max(page + siblings, 3 + siblings * 2));
  const out: (number | null)[] = [1];
  // A gap never hides a single page: that page shows instead.
  if (start > 3) out.push(null);
  for (let n = start === 3 ? 2 : start; n <= (end === count - 2 ? count - 1 : end); n++) out.push(n);
  if (end < count - 2) out.push(null);
  out.push(count);
  return out;
}

export interface PaginationProps extends Omit<ComponentProps<"nav">, "onChange"> {
  pageCount: number;
  /** The current page, from 1. Leave out and use defaultPage for an uncontrolled pagination. */
  page?: number;
  defaultPage?: number;
  onPageChange?: (page: number) => void;
  /** Pages shown on each side of the current one. */
  siblings?: number;
  /** Renders links instead of buttons, for pages with their own address. */
  getHref?: (page: number) => string;
  /** With pageSizes, shows a page-size select. */
  pageSize?: number;
  pageSizes?: number[];
  onPageSizeChange?: (size: number) => void;
  /** The page-size select's label. */
  pageSizeLabel?: ReactNode;
  previousLabel?: string;
  nextLabel?: string;
}

/**
 * Previous and next, page numbers with gaps, and an optional page size. How the current page is marked (a fill, an
 * outline or a bar under it) comes from the influence.
 */
export function Pagination({
  pageCount,
  page: pageProp,
  defaultPage = 1,
  onPageChange,
  siblings = 1,
  getHref,
  pageSize,
  pageSizes,
  onPageSizeChange,
  pageSizeLabel = "Rows per page",
  previousLabel = "Previous",
  nextLabel = "Next",
  className,
  "aria-label": label = "Pagination",
  ...props
}: PaginationProps) {
  const [own, setOwn] = useState(defaultPage);
  const page = Math.min(Math.max(1, pageProp ?? own), Math.max(1, pageCount));
  const go = (n: number) => {
    if (n < 1 || n > pageCount || n === page) return;
    if (pageProp === undefined) setOwn(n);
    onPageChange?.(n);
  };

  const control = (n: number, content: ReactNode, extra: { className?: string; "aria-label": string; current?: boolean; disabled?: boolean; rel?: string }) => {
    const cls = cx("sui-pagination-page", extra.className);
    const common = { className: cls, "aria-label": extra["aria-label"], "aria-current": extra.current ? ("page" as const) : undefined, "data-active": extra.current ? "" : undefined };
    if (getHref && !extra.disabled) {
      return (
        <a {...common} href={getHref(n)} rel={extra.rel} onClick={() => go(n)}>
          {content}
        </a>
      );
    }
    if (getHref) return <span {...common} aria-disabled="true" data-disabled="">{content}</span>;
    return (
      <button type="button" {...common} disabled={extra.disabled} onClick={() => go(n)}>
        {content}
      </button>
    );
  };

  return (
    <nav aria-label={label} className={cx("sui-pagination", className)} {...props}>
      <ul className="sui-pagination-list">
        <li>
          {control(page - 1, <><ChevronLeftIcon /><span className="sui-pagination-direction-label">{previousLabel}</span></>, { className: "sui-pagination-direction", "aria-label": `${previousLabel} page`, disabled: page <= 1, rel: "prev" })}
        </li>
        {pageRange(page, pageCount, siblings).map((n, i) => (
          <li key={n ?? `gap-${i}`}>
            {n == null ? (
              <span className="sui-pagination-ellipsis" aria-hidden="true">…</span>
            ) : (
              control(n, n, { "aria-label": `Page ${n}`, current: n === page })
            )}
          </li>
        ))}
        <li>
          {control(page + 1, <><span className="sui-pagination-direction-label">{nextLabel}</span><ChevronRightIcon /></>, { className: "sui-pagination-direction", "aria-label": `${nextLabel} page`, disabled: page >= pageCount, rel: "next" })}
        </li>
      </ul>
      {pageSizes && pageSizes.length > 0 && (
        <div className="sui-pagination-size">
          <span aria-hidden="true">{pageSizeLabel}</span>
          <Select
            size="sm"
            aria-label={typeof pageSizeLabel === "string" ? pageSizeLabel : "Rows per page"}
            items={pageSizes.map((s) => ({ value: String(s), label: String(s) }))}
            value={pageSize != null ? String(pageSize) : undefined}
            defaultValue={pageSize == null ? String(pageSizes[0]) : undefined}
            onValueChange={(v) => v != null && onPageSizeChange?.(Number(v))}
          />
        </div>
      )}
    </nav>
  );
}
