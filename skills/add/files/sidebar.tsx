"use client";

import { Drawer as BaseDrawer } from "@base-ui/react/drawer";
import { Menu as BaseMenu } from "@base-ui/react/menu";
import { type MouseEvent, type ReactNode, useId, useState } from "react";
import { initials } from "./avatar";
import { CountBadge } from "./badge";
import { cx } from "./lib";
import { CheckIcon, ChevronDownIcon, ChevronsUpDownIcon, CloseIcon, SidebarIcon } from "./icon-set";
import { PHONE_QUERY, useMediaQuery } from "./media-query";
import { visuallyHidden } from "./motion";
import { useSansa } from "./provider";
import { useReducedMotion } from "./swap";
import { Tooltip } from "./tooltip";
import { type ThemeChoice, UserMenu } from "./usermenu";

export interface SidebarItem {
  id: string;
  label: string;
  icon?: ReactNode;
  href?: string;
  /** A number shown at the end of the row; when collapsed, a dot on the icon. */
  count?: number;
  /** What the count means, read after it, e.g. "unread". */
  countLabel?: string;
  /** Any other end-of-row mark, such as a Badge. */
  badge?: ReactNode;
  /** A nested level. The parent becomes a button that shows them. */
  children?: SidebarItem[];
}

export interface SidebarGroup {
  id: string;
  /** Names the group's list. Leave out for an unlabeled first group. */
  label?: string;
  items: SidebarItem[];
}

export interface SidebarWorkspace {
  id: string;
  name: string;
  /** A second line, such as the plan. */
  meta?: string;
  /** A logo; initials otherwise. */
  mark?: ReactNode;
}

export interface SidebarUser {
  name: string;
  email: string;
  src?: string;
}

export interface SidebarProps {
  groups: SidebarGroup[];
  /** The id of the current page's item. */
  current?: string;
  onNavigate?: (item: SidebarItem, event: MouseEvent) => void;
  collapsed?: boolean;
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  workspaces?: SidebarWorkspace[];
  workspace?: string;
  onWorkspaceChange?: (id: string) => void;
  /** Extra rows at the end of the workspace menu, as MenuItem. */
  workspaceActions?: ReactNode;
  user?: SidebarUser;
  /** Rows in the user's menu, as MenuItem. */
  userMenu?: ReactNode;
  onSignOut?: () => void;
  theme?: ThemeChoice;
  onThemeChange?: (theme: ThemeChoice) => void;
  /** On a phone-width screen the sidebar is a drawer; these open and close it. */
  mobileOpen?: boolean;
  onMobileOpenChange?: (open: boolean) => void;
  /** Names the nav landmark. */
  "aria-label"?: string;
  /** Words for screen readers and tooltips. */
  labels?: Partial<{ collapse: string; expand: string; workspaces: string; drawer: string; close: string }>;
  className?: string;
}

const WORDS = { collapse: "Collapse sidebar", expand: "Expand sidebar", workspaces: "Workspaces", drawer: "Navigation", close: "Close navigation" };

const contains = (item: SidebarItem, id?: string): boolean => id != null && (item.id === id || (item.children ?? []).some((c) => contains(c, id)));
const nameOf = (item: SidebarItem) => (item.count ? `${item.label}, ${item.count}${item.countLabel ? ` ${item.countLabel}` : ""}` : item.label);

/**
 * The app's main navigation down the side: a workspace switcher, labeled groups of links with counts and nested
 * levels, and the signed-in person at the bottom. It collapses to icons with tooltips, and on a phone-width screen it
 * is a drawer from the start edge. Rows, the current-page mark, widths and motion come from the influence.
 */
export function Sidebar({
  groups,
  current,
  onNavigate,
  collapsed: collapsedProp,
  defaultCollapsed = false,
  onCollapsedChange,
  workspaces,
  workspace,
  onWorkspaceChange,
  workspaceActions,
  user,
  userMenu,
  onSignOut,
  theme,
  onThemeChange,
  mobileOpen = false,
  onMobileOpenChange,
  "aria-label": label = "Main",
  labels,
  className,
}: SidebarProps) {
  const words = { ...WORDS, ...labels };
  const phone = useMediaQuery(PHONE_QUERY);
  const reduced = useReducedMotion();
  const { container, dir } = useSansa();
  const [own, setOwn] = useState(defaultCollapsed);
  const collapsed = !phone && (collapsedProp ?? own);
  const setCollapsed = (next: boolean) => {
    if (collapsedProp == null) setOwn(next);
    onCollapsedChange?.(next);
  };
  const navId = useId();

  const body = (placement: "inline" | "drawer") => {
    // Beside the page it is a landmark of its own, so the workspace and the signed-in person are in one too.
    const Root = placement === "inline" ? "aside" : "div";
    return (
    <Root
      className={cx("sui-sidebar", className)}
      aria-label={placement === "inline" ? words.drawer : undefined}
      data-collapsed={collapsed ? "true" : "false"}
      data-placement={placement}
      style={reduced ? { transition: "none" } : undefined}
    >
      {(workspaces?.length || placement === "inline") && (
        <div className="sui-sidebar-header">
          {workspaces && workspaces.length > 0 && (
            <WorkspaceSwitcher workspaces={workspaces} current={workspace} onChange={onWorkspaceChange} actions={workspaceActions} label={words.workspaces} collapsed={collapsed} />
          )}
          {placement === "inline" && (
            <Tooltip content={collapsed ? words.expand : words.collapse} side={collapsed ? "inline-end" : "bottom"}>
              <button
                type="button"
                className="sui-sidebar-toggle"
                aria-label={collapsed ? words.expand : words.collapse}
                aria-expanded={!collapsed}
                aria-controls={navId}
                onClick={() => setCollapsed(!collapsed)}
              >
                <SidebarIcon />
              </button>
            </Tooltip>
          )}
        </div>
      )}
      <nav id={navId} className="sui-sidebar-nav" aria-label={label}>
        {groups.map((g) => (
          <Group key={g.id} group={g} current={current} collapsed={collapsed} onNavigate={(item, e) => {
            onNavigate?.(item, e);
            if (placement === "drawer") onMobileOpenChange?.(false);
          }} />
        ))}
      </nav>
      {user && (
        <div className="sui-sidebar-footer">
          <div className="sui-sidebar-user">
            <UserMenu name={user.name} email={user.email} src={user.src} side={collapsed ? "inline-end" : "top"} align={collapsed ? "end" : "start"} onSignOut={onSignOut} theme={theme} onThemeChange={onThemeChange}>
              {userMenu}
            </UserMenu>
            <span className="sui-sidebar-user-text">
              <span className="sui-sidebar-user-name">{user.name}</span>
              <span className="sui-sidebar-user-email">{user.email}</span>
            </span>
          </div>
        </div>
      )}
    </Root>
    );
  };

  if (!phone) return body("inline");
  return (
    <BaseDrawer.Root open={mobileOpen} onOpenChange={(open) => onMobileOpenChange?.(open)} swipeDirection={dir === "rtl" ? "right" : "left"}>
      <BaseDrawer.Portal container={container}>
        <BaseDrawer.Backdrop className="sui-drawer-backdrop" />
        <BaseDrawer.Viewport>
          <BaseDrawer.Popup className="sui-drawer" data-side="start" style={(state) => ({ display: "flex", flexDirection: "column", ...(state.swiping ? { transition: "none" } : null) })}>
            <div className="sui-drawer-header">
              <div className="sui-drawer-heading">
                <BaseDrawer.Title className="sui-drawer-title">{words.drawer}</BaseDrawer.Title>
              </div>
              <BaseDrawer.Close className="sui-drawer-close" aria-label={words.close}>
                <CloseIcon />
              </BaseDrawer.Close>
            </div>
            {body("drawer")}
          </BaseDrawer.Popup>
        </BaseDrawer.Viewport>
      </BaseDrawer.Portal>
    </BaseDrawer.Root>
  );
}

function WorkspaceSwitcher({ workspaces, current, onChange, actions, label, collapsed }: { workspaces: SidebarWorkspace[]; current?: string; onChange?: (id: string) => void; actions?: ReactNode; label: string; collapsed: boolean }) {
  const { container } = useSansa();
  const active = workspaces.find((w) => w.id === current) ?? workspaces[0]!;
  const mark = (w: SidebarWorkspace) => <span className="sui-sidebar-mark" aria-hidden="true">{w.mark ?? initials(w.name)}</span>;
  return (
    <BaseMenu.Root>
      <BaseMenu.Trigger className="sui-sidebar-workspace">
        {mark(active)}
        <span className="sui-sidebar-workspace-text">
          <span className="sui-sidebar-workspace-name">{active.name}</span>
          {active.meta && <span className="sui-sidebar-workspace-meta">{active.meta}</span>}
        </span>
        <span className="sui-sidebar-chevron" data-expanded="" aria-hidden="true">
          <ChevronsUpDownIcon />
        </span>
        {/* The name is the text itself, not an aria-label, so it always holds the words on the button. Collapsed, those are gone. */}
        <span style={visuallyHidden}>{collapsed ? `${active.name}, ` : ", "}{label}</span>
      </BaseMenu.Trigger>
      <BaseMenu.Portal container={container}>
        <BaseMenu.Positioner className="sui-menu-positioner" side={collapsed ? "inline-end" : "bottom"} align="start" sideOffset={6} collisionPadding={8}>
          <BaseMenu.Popup className="sui-menu" style={{ minWidth: 220 }}>
            <BaseMenu.RadioGroup value={active.id} onValueChange={(v) => onChange?.(v as string)}>
              <BaseMenu.GroupLabel className="sui-menu-label">{label}</BaseMenu.GroupLabel>
              {workspaces.map((w) => (
                <BaseMenu.RadioItem key={w.id} value={w.id} className="sui-menu-item">
                  {mark(w)}
                  <span className="sui-menu-text">{w.name}</span>
                  <BaseMenu.RadioItemIndicator className="sui-usermenu-check" keepMounted>
                    <CheckIcon />
                  </BaseMenu.RadioItemIndicator>
                </BaseMenu.RadioItem>
              ))}
            </BaseMenu.RadioGroup>
            {actions != null && (
              <>
                <BaseMenu.Separator className="sui-menu-separator" />
                {actions}
              </>
            )}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}

interface RowProps {
  current?: string;
  collapsed: boolean;
  onNavigate: (item: SidebarItem, event: MouseEvent) => void;
}

function Group({ group, ...row }: RowProps & { group: SidebarGroup }) {
  const id = useId();
  return (
    <div className="sui-sidebar-group">
      {group.label && (
        <h2 id={id} className="sui-sidebar-group-label">
          {group.label}
        </h2>
      )}
      <ul className="sui-sidebar-list" aria-labelledby={group.label ? id : undefined}>
        {group.items.map((item) => (
          <Row key={item.id} item={item} {...row} />
        ))}
      </ul>
    </div>
  );
}

function Contents({ item, collapsed }: { item: SidebarItem; collapsed: boolean }) {
  return (
    <>
      {item.icon != null && (
        <span className="sui-sidebar-icon" aria-hidden="true">
          {item.icon}
          {collapsed && !!item.count && <span className="sui-sidebar-dot" />}
        </span>
      )}
      <span className="sui-sidebar-label">{item.label}</span>
      {(item.badge != null || !!item.count) && (
        <span className="sui-sidebar-count">
          {item.badge ?? <CountBadge count={item.count} aria-label={item.countLabel ? `${item.count} ${item.countLabel}` : undefined} />}
        </span>
      )}
    </>
  );
}

/** Every descendant with its depth below the parent, for the collapsed menu, which has no nested lists of its own. */
function descendants(items: SidebarItem[], depth = 0, parent?: string): { item: SidebarItem; depth: number; parent?: string }[] {
  return items.flatMap((item) => [{ item, depth, parent }, ...descendants(item.children ?? [], depth + 1, item.label)]);
}

function Row({ item, current, collapsed, onNavigate, depth = 0 }: RowProps & { item: SidebarItem; depth?: number }) {
  const { container } = useSansa();
  const holdsCurrent = contains(item, current);
  const [open, setOpen] = useState(holdsCurrent);
  const subId = useId();
  const isCurrent = item.id === current;

  if (item.children?.length) {
    if (collapsed) {
      // Collapsed, a parent opens its children in a menu beside the rail.
      return (
        <li className="sui-sidebar-item">
          <BaseMenu.Root>
            <BaseMenu.Trigger className="sui-sidebar-link" aria-label={item.label} data-active={holdsCurrent ? "" : undefined}>
              <Contents item={item} collapsed />
            </BaseMenu.Trigger>
            <BaseMenu.Portal container={container}>
              <BaseMenu.Positioner className="sui-menu-positioner" side="inline-end" align="start" sideOffset={8} collisionPadding={8}>
                <BaseMenu.Popup className="sui-menu">
                  <BaseMenu.Group>
                    <BaseMenu.GroupLabel className="sui-menu-label">{item.label}</BaseMenu.GroupLabel>
                    {descendants(item.children).map(({ item: c, depth: d, parent }) => {
                      // Deeper levels step in, so the hierarchy still reads.
                      const inset = d ? `calc(var(--sui-menu-item-pad-x) + ${d * 16}px)` : undefined;
                      // A parent without a page of its own heads its children instead of linking nowhere.
                      if (c.children?.length && !c.href)
                        return (
                          <div key={c.id} className="sui-menu-label" role="presentation" style={{ paddingInlineStart: inset }}>
                            {c.label}
                          </div>
                        );
                      return (
                        <BaseMenu.LinkItem
                          key={c.id}
                          href={c.href ?? "#"}
                          className="sui-menu-item"
                          style={{ textDecoration: "none", paddingInlineStart: inset }}
                          aria-current={c.id === current ? "page" : undefined}
                          // The heading above is drawn, not read, so a nested link says which parent it belongs to.
                          aria-label={d ? `${nameOf(c)}, in ${parent}` : undefined}
                          onClick={(e) => onNavigate(c, e)}
                        >
                          <span className="sui-menu-text">{c.label}</span>
                          {!!c.count && <CountBadge count={c.count} />}
                          {c.id === current && <CheckIcon />}
                        </BaseMenu.LinkItem>
                      );
                    })}
                  </BaseMenu.Group>
                </BaseMenu.Popup>
              </BaseMenu.Positioner>
            </BaseMenu.Portal>
          </BaseMenu.Root>
        </li>
      );
    }
    return (
      <li className="sui-sidebar-item">
        <button
          type="button"
          className="sui-sidebar-link"
          aria-expanded={open}
          aria-controls={subId}
          // A closed parent of the current page carries the mark, so it is never lost.
          data-active={!open && holdsCurrent ? "" : undefined}
          onClick={() => setOpen(!open)}
        >
          <Contents item={item} collapsed={false} />
          <span className="sui-sidebar-chevron" data-expanded={open ? "" : undefined} aria-hidden="true">
            <ChevronDownIcon />
          </span>
        </button>
        <ul id={subId} className="sui-sidebar-sub" style={{ ["--_sbdepth" as string]: depth + 1, ...(open ? null : { display: "none" }) }}>
          {item.children.map((c) => (
            <Row key={c.id} item={c} current={current} collapsed={false} onNavigate={onNavigate} depth={depth + 1} />
          ))}
        </ul>
      </li>
    );
  }

  const link = (
    <a
      href={item.href ?? "#"}
      className="sui-sidebar-link"
      data-active={isCurrent ? "" : undefined}
      aria-current={isCurrent ? "page" : undefined}
      aria-label={collapsed ? nameOf(item) : undefined}
      onClick={(e) => onNavigate(item, e)}
    >
      <Contents item={item} collapsed={collapsed} />
    </a>
  );
  return (
    <li className="sui-sidebar-item">
      {collapsed ? (
        <Tooltip content={nameOf(item)} side="inline-end">
          {link}
        </Tooltip>
      ) : (
        link
      )}
    </li>
  );
}
