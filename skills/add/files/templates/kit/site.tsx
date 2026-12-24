"use client";

import { Button } from "../../button";
import { Drawer } from "../../drawer";
import { NavigationMenu, type NavigationMenuItem } from "../../navigationmenu";
import type { ReactNode } from "react";
import { Icon } from "../kit/icons";

export const Skip = () => <a className="k-skip" href="#main">Skip to content</a>;

export interface SiteHeaderProps {
  brand: ReactNode;
  /** Every item needs an href or sections; the phone menu lists both. */
  items: NavigationMenuItem[];
  /** One or two buttons. Wrap the ones a phone can do without in <span className="k-wide">. */
  actions?: ReactNode;
  className?: string;
}

/** A site's top bar: the brand, its navigation and one or two actions. On a phone the navigation moves into a drawer. */
export function SiteHeader({ brand, items, actions, className }: SiteHeaderProps) {
  const links = items.flatMap((i) => (i.href ? [{ label: i.label, href: i.href }] : (i.sections ?? []).flatMap((s) => s.links.map((l) => ({ label: l.title, href: l.href })))));
  return (
    <header className={className ? `k-header ${className}` : "k-header"}>
      <Skip />
      <div className="k-wrap k-header-in">
        <a className="k-brand" href="#top">{brand}</a>
        <div className="k-nav">
          <NavigationMenu items={items} label="Main" />
        </div>
        <div className="k-header-end">
          {actions}
          <span className="k-menu">
            <Drawer title="Menu" trigger={<Button variant="ghost" iconOnly aria-label="Open menu"><Icon name="menu" /></Button>}>
              <nav aria-label="Menu" className="k-menu-list">
                {links.map((l) => <a key={l.label} href={l.href}>{l.label}</a>)}
              </nav>
            </Drawer>
          </span>
        </div>
      </div>
    </header>
  );
}

/** Text that belongs to a heading: the heading, a lead line and buttons, start-aligned. */
export function Intro({ title, lead, children, as: H = "h2", className }: { title: ReactNode; lead?: ReactNode; children?: ReactNode; as?: "h1" | "h2"; className?: string }) {
  return (
    <div className={className ? `k-stack ${className}` : "k-stack"}>
      <H className={H === "h1" ? "k-display" : "k-h2"}>{title}</H>
      {lead && <p className="k-lead">{lead}</p>}
      {children && <div className="k-row k-actions">{children}</div>}
    </div>
  );
}
