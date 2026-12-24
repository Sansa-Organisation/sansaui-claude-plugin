"use client";

import { Collapsible } from "@base-ui/react/collapsible";
import { type ComponentProps, type CSSProperties, type MouseEvent, type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { cx } from "./lib";
import { Button } from "./button";
import { Drawer } from "./drawer";
import { ChevronDownIcon, MenuIcon } from "./icon-set";
import { NavigationMenu, type NavigationMenuItem } from "./navigationmenu";
import { linkElement, type RenderLink } from "./render-link";

export interface SiteHeaderProps {
  /** Your mark, your name, or both. */
  brand: ReactNode;
  /** Where the brand leads. Default "/". */
  brandHref?: string;
  /** The brand link's name for screen readers. Needed when the brand is only a picture. */
  brandLabel?: string;
  /** The links, the same as NavigationMenu's: `{ label, href }` for a link, `{ label, sections }` for a panel of links. */
  items: NavigationMenuItem[];
  /** What stays in the bar at every width. Keep it to one button, and a cart or a search beside it at most. */
  actions?: ReactNode;
  /** What moves into the menu together with the links, such as a sign-in link. */
  menuActions?: ReactNode;
  /** Keeps the bar at the top while the page scrolls. */
  sticky?: boolean;
  /** Where the links sit between the brand and the buttons. */
  align?: "start" | "center" | "end";
  /** The width of your page's content without the space at its sides, so the bar lines up with it. Default 1200. */
  maxWidth?: number | string;
  /** The space at the sides of your page, when it isn't the default 16px on a phone and 24px on a wide screen. */
  gutter?: number | string;
  /** The id the skip link jumps to: give your page's `<main>` this id. Default "main". Without such an id it goes to the `<main>`. */
  skipTo?: string;
  skipLabel?: string;
  /** Names the navigation for screen readers. */
  label?: string;
  /** Title of the menu the links move into. */
  menuTitle?: string;
  /** Name of the button that opens it. */
  openLabel?: string;
  /** Name of the button that closes it. */
  closeLabel?: string;
  /** Your router's link for the brand and every link: an element such as `<NextLink href="" />`, or a function that gets the link's props. Each link's own href is filled in. */
  renderLink?: RenderLink;
  className?: string;
}

const size = (v?: number | string) => (typeof v === "number" ? `${v}px` : v);

/**
 * The top of a website: the brand, the main links and one or two buttons. The links stay in the bar as long as they fit,
 * and otherwise move into a menu, whatever the width of the screen: three short links stay where seven don't.
 */
export function SiteHeader({
  brand, brandHref = "/", brandLabel, items, actions, menuActions, sticky = false, align = "start", maxWidth, gutter, skipTo = "main", skipLabel = "Skip to content",
  label = "Main", menuTitle = "Menu", openLabel = "Open menu", closeLabel = "Close menu", renderLink, className,
}: SiteHeaderProps) {
  const row = useRef<HTMLDivElement>(null);
  const brandRef = useRef<HTMLSpanElement>(null);
  const nav = useRef<HTMLDivElement>(null);
  const extra = useRef<HTMLDivElement>(null);
  const always = useRef<HTMLDivElement>(null);
  // Unknown until measured: until then the stylesheet goes by the bar's width.
  const [fits, setFits] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => {
    const [bar, name, links, more, fixed] = [row.current, brandRef.current, nav.current, extra.current, always.current];
    if (!bar || !name || !links || !fixed || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const style = getComputedStyle(bar);
      const gap = Number.parseFloat(style.columnGap) || 0;
      const endGap = Number.parseFloat(getComputedStyle(fixed).columnGap) || 0;
      const buttons = [more, fixed].map((el) => el?.offsetWidth ?? 0).filter(Boolean);
      const end = buttons.reduce((sum, w) => sum + w, 0) + endGap * Math.max(0, buttons.length - 1);
      const need = name.offsetWidth + gap + links.offsetWidth + (end ? gap + end : 0);
      const enough = need <= bar.clientWidth;
      setFits(enough);
      if (enough) setOpen(false);
    };
    measure();
    const watch = new ResizeObserver(measure);
    for (const el of [bar, name, links, more, fixed]) if (el) watch.observe(el);
    return () => watch.disconnect();
  }, [!!menuActions]);

  const shown = (on: boolean) => (fits === null ? {} : on ? { "data-expanded": "" } : { "data-limited": "" });
  // Opening a link in a new tab leaves the menu as it is.
  const follow = (e: MouseEvent) => {
    if (!(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) setOpen(false);
  };
  const link = (props: ComponentProps<"a"> & { "data-active"?: string }) => linkElement({ ...props, onClick: follow }, renderLink);
  const menuLink = (text: ReactNode, href: string | undefined, current?: boolean) =>
    link({ className: "sui-siteheader-menu-link", href, "aria-current": current ? "page" : undefined, "data-active": current ? "" : undefined, children: text });

  return (
    <header
      className={cx("sui-siteheader", className)}
      data-sticky={sticky || undefined}
      style={{ "--_align": align === "start" ? undefined : align === "end" ? "flex-end" : "center", ...(align === "center" && fits ? { "--_sides": "1 1 0", "--_least": "max-content", "--_links": "none" } : undefined), "--sui-siteheader-max-width": size(maxWidth), "--_gutter": size(gutter) } as CSSProperties}
    >
      <a
        className="sui-siteheader-skip"
        href={`#${skipTo}`}
        onClick={(e) => {
          const main = document.getElementById(skipTo) ?? document.querySelector<HTMLElement>("main");
          if (!main) return;
          e.preventDefault();
          if (!main.hasAttribute("tabindex")) main.tabIndex = -1;
          main.focus({ preventScroll: true });
          main.scrollIntoView();
        }}
      >
        {skipLabel}
      </a>
      <div ref={row} className="sui-siteheader-row">
        <div className="sui-siteheader-start">{linkElement({ className: "sui-siteheader-brand", href: brandHref, "aria-label": brandLabel, children: brand }, renderLink)}</div>
        {/* The brand's full width, for measuring: the visible one may wrap on a narrow phone. */}
        <span className="sui-siteheader-nav" data-limited="" aria-hidden="true">
          <span ref={brandRef} className="sui-siteheader-fit">
            <span className="sui-siteheader-brand">{brand}</span>
          </span>
        </span>
        <div className="sui-siteheader-nav" {...shown(fits === true)}>
          <div ref={nav} className="sui-siteheader-fit">
            <NavigationMenu items={items} label={label} renderLink={renderLink} />
          </div>
        </div>
        <div className="sui-siteheader-end">
          {menuActions != null && (
            <div className="sui-siteheader-extra" {...shown(fits === true)}>
              <div ref={extra} className="sui-siteheader-fit">
                {menuActions}
              </div>
            </div>
          )}
          <div ref={always} className="sui-siteheader-actions">
            {actions}
          </div>
          <div className="sui-siteheader-menu" {...shown(fits === false)}>
            <Drawer
              open={open}
              onOpenChange={setOpen}
              title={menuTitle}
              closeLabel={closeLabel}
              trigger={
                <Button variant="ghost" iconOnly aria-label={openLabel}>
                  <MenuIcon size={20} />
                </Button>
              }
              footer={menuActions != null ? <div className="sui-siteheader-menu-footer">{menuActions}</div> : undefined}
            >
              <nav aria-label={label}>
                <ul className="sui-siteheader-menu-list">
                  {items.map((item) => (
                    <li key={item.label}>
                      {item.sections ? (
                        <Collapsible.Root className="sui-siteheader-menu-group" defaultOpen={item.current || item.sections.some((s) => s.links.some((l) => l.current))}>
                          <Collapsible.Trigger
                            className="sui-siteheader-menu-link"
                            render={(props, state) => (
                              <button {...props}>
                                {item.label}
                                <span className="sui-siteheader-menu-chevron" data-open={state.open ? "" : undefined}>
                                  <ChevronDownIcon />
                                </span>
                              </button>
                            )}
                          />
                          <Collapsible.Panel className="sui-siteheader-menu-panel">
                            {item.sections.map((section, i) => (
                              <div key={section.heading ?? i}>
                                {section.heading && <h3 className="sui-siteheader-menu-heading">{section.heading}</h3>}
                                <ul className="sui-siteheader-menu-list">
                                  {section.links.map((l) => (
                                    <li key={l.href}>{menuLink(l.title, l.href, l.current)}</li>
                                  ))}
                                </ul>
                              </div>
                            ))}
                          </Collapsible.Panel>
                        </Collapsible.Root>
                      ) : (
                        menuLink(item.label, item.href, item.current)
                      )}
                    </li>
                  ))}
                </ul>
              </nav>
            </Drawer>
          </div>
        </div>
      </div>
    </header>
  );
}
