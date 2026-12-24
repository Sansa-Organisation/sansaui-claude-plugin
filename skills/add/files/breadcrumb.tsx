"use client";

import { Menu as BaseMenu } from "@base-ui/react/menu";
import { cloneElement, type ComponentProps, Fragment, type ReactElement, type ReactNode } from "react";
import { cx } from "./lib";
import { useSansa } from "./provider";

export interface BreadcrumbItem {
  label: ReactNode;
  /** Where the level lives. The last item is the current page and needs none. */
  href?: string;
}

export interface BreadcrumbProps extends Omit<ComponentProps<"nav">, "children"> {
  /** Top level first; the last item is the current page. */
  items: BreadcrumbItem[];
  /** Above this many items, the levels after the first collapse into a menu, keeping the last two. */
  maxItems?: number;
  /** Renders each link, for a router's link component: ({ href, className, children }) => <Link … />. */
  renderLink?: (props: { href: string; className: string; children: ReactNode }) => ReactElement;
  /** Names the collapsed-levels button for screen readers. */
  moreLabel?: string;
}

const Separator = () => <span className="sui-breadcrumb-separator" aria-hidden="true" />;

/**
 * Where the page sits, as a trail of links up to the top. The links, the mark between them and their hover come from
 * the influence. Long trails collapse their middle levels into a menu.
 */
export function Breadcrumb({ items, maxItems = 4, renderLink, moreLabel = "Show hidden levels", className, "aria-label": label = "Breadcrumb", ...props }: BreadcrumbProps) {
  const { container } = useSansa();
  const collapse = items.length > maxItems && items.length > 3;
  const tail = Math.max(2, maxItems - 2);
  const hidden = collapse ? items.slice(1, items.length - tail) : [];
  const shown = collapse ? [items[0]!, ...items.slice(items.length - tail)] : items;
  const link = (href: string, children: ReactNode) =>
    renderLink ? renderLink({ href, className: "sui-breadcrumb-link", children }) : <a href={href} className="sui-breadcrumb-link">{children}</a>;

  return (
    <nav aria-label={label} className={cx("sui-breadcrumb", className)} {...props}>
      <ol className="sui-breadcrumb-list">
        {shown.map((item, i) => {
          const last = i === shown.length - 1;
          return (
            <Fragment key={i}>
              <li className="sui-breadcrumb-item">
                {last || item.href == null ? (
                  <span className="sui-breadcrumb-current" aria-current={last ? "page" : undefined}>
                    {item.label}
                  </span>
                ) : (
                  link(item.href, item.label)
                )}
                {!last && <Separator />}
              </li>
              {collapse && i === 0 && (
                <li className="sui-breadcrumb-item">
                  <BaseMenu.Root>
                    <BaseMenu.Trigger className="sui-breadcrumb-link sui-breadcrumb-more" aria-label={moreLabel}>
                      <span aria-hidden="true">…</span>
                    </BaseMenu.Trigger>
                    <BaseMenu.Portal container={container}>
                      <BaseMenu.Positioner className="sui-menu-positioner" side="bottom" align="start" sideOffset={6} collisionPadding={8}>
                        <BaseMenu.Popup className="sui-menu">
                          {hidden.map((h, j) =>
                            h.href != null ? (
                              <BaseMenu.LinkItem key={j} href={h.href} className="sui-menu-item" render={renderLink ? (p) => cloneElement(renderLink({ href: h.href!, className: "sui-menu-item", children: p.children as ReactNode }), p) : undefined}>
                                <span className="sui-menu-text">{h.label}</span>
                              </BaseMenu.LinkItem>
                            ) : (
                              <BaseMenu.Item key={j} className="sui-menu-item" disabled>
                                <span className="sui-menu-text">{h.label}</span>
                              </BaseMenu.Item>
                            ),
                          )}
                        </BaseMenu.Popup>
                      </BaseMenu.Positioner>
                    </BaseMenu.Portal>
                  </BaseMenu.Root>
                  <Separator />
                </li>
              )}
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
