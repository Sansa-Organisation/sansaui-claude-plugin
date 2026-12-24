"use client";

import { NavigationMenu as Base } from "@base-ui/react/navigation-menu";
import { type ComponentProps, type CSSProperties, useId } from "react";
import { cx } from "./lib";
import { ChevronDownIcon } from "./icon-set";
import { useSansa } from "./provider";
import { linkElement, type RenderLink } from "./render-link";

export interface NavigationMenuLink {
  title: string;
  description?: string;
  href: string;
  /** This link is the page being shown. */
  current?: boolean;
}

export interface NavigationMenuSection {
  heading?: string;
  links: NavigationMenuLink[];
}

export interface NavigationMenuItem {
  label: string;
  /** A plain link in the bar. Leave out when the item opens a panel. */
  href?: string;
  /** This item is the page (or section) being shown. */
  current?: boolean;
  /** Columns of links shown in the item's panel. */
  sections?: NavigationMenuSection[];
}

export interface NavigationMenuProps {
  items: NavigationMenuItem[];
  /** Names the navigation landmark for screen readers. */
  label?: string;
  /** Milliseconds a pointer rests on a trigger before its panel opens. */
  delay?: number;
  /** Your router's link for every link in the menu: an element such as `<NextLink href="" />`, or a function that gets the link's props. Each link's own href is filled in. */
  renderLink?: RenderLink;
  className?: string;
}

/**
 * A top bar of items, some opening a panel of grouped links (a mega menu). Base UI runs the keyboard: arrow keys move
 * along the bar, Enter, Space or Down opens a panel, Tab enters it and Escape closes it.
 */
export function NavigationMenu({ items, label = "Main", delay = 50, renderLink, className }: NavigationMenuProps) {
  const { container } = useSansa();
  const id = useId();
  const render = renderLink ? (props: ComponentProps<"a">) => linkElement(props, renderLink) : undefined;
  return (
    <Base.Root className={cx("sui-navigationmenu", className)} aria-label={label} delay={delay}>
      <Base.List className="sui-navigationmenu-list">
        {items.map((item) => (
          <Base.Item key={item.label} value={item.label}>
            {item.sections ? (
              <>
                <Base.Trigger className="sui-navigationmenu-trigger" data-active={item.current ? "" : undefined}>
                  {item.label}
                  <Base.Icon className="sui-navigationmenu-chevron">
                    <ChevronDownIcon />
                  </Base.Icon>
                </Base.Trigger>
                <Base.Content className="sui-navigationmenu-content" style={{ "--_cols": item.sections.length } as CSSProperties}>
                  {item.sections.map((section, i) => (
                    <div className="sui-navigationmenu-section" key={section.heading ?? i}>
                      {section.heading && (
                        <h3 className="sui-navigationmenu-heading" id={`${id}-${slug(item.label)}-${i}`}>
                          {section.heading}
                        </h3>
                      )}
                      <ul className="sui-navigationmenu-links" aria-labelledby={section.heading ? `${id}-${slug(item.label)}-${i}` : undefined}>
                        {section.links.map((link) => (
                          <li key={link.href}>
                            <Base.Link className="sui-navigationmenu-link" href={link.href} active={link.current} closeOnClick render={render}>
                              <span className="sui-navigationmenu-link-title">{link.title}</span>
                              {link.description && <span className="sui-navigationmenu-link-description">{link.description}</span>}
                            </Base.Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </Base.Content>
              </>
            ) : (
              <Base.Link className="sui-navigationmenu-trigger" href={item.href} active={item.current} render={render}>
                {item.label}
              </Base.Link>
            )}
          </Base.Item>
        ))}
      </Base.List>
      <Base.Portal container={container}>
        <Base.Positioner
          className="sui-navigationmenu-positioner"
          side="bottom"
          align="start"
          collisionPadding={16}
          collisionAvoidance={{ side: "none" }}
          // The first placement jumps into place; later ones slide between triggers.
          style={(state) => (state.instant ? { transition: "none" } : undefined)}
        >
          <Base.Popup className="sui-navigationmenu-popup">
            <Base.Viewport className="sui-navigationmenu-viewport" />
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
