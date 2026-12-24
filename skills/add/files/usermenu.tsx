"use client";

import { Menu as BaseMenu } from "@base-ui/react/menu";
import type { ReactNode } from "react";
import { Avatar } from "./avatar";
import { cx } from "./lib";
import { CheckIcon } from "./icon-set";
import { MenuItem, MenuSeparator } from "./menu";
import { visuallyHidden } from "./motion";
import { useSansa } from "./provider";

import type { ThemeChoice } from "./themeswitcher";
export type { ThemeChoice };

export interface UserMenuProps {
  name: string;
  email: string;
  src?: string;
  /** Rows between the header and the theme choice, as MenuItem. */
  children?: ReactNode;
  theme?: ThemeChoice;
  onThemeChange?: (theme: ThemeChoice) => void;
  onSignOut?: () => void;
  signOutLabel?: string;
  themeLabel?: string;
  themeLabels?: Partial<Record<ThemeChoice, string>>;
  side?: "top" | "bottom" | "left" | "right" | "inline-start" | "inline-end";
  align?: "start" | "center" | "end";
  className?: string;
}

const THEMES: Record<ThemeChoice, string> = { light: "Light", dark: "Dark", system: "System" };

/**
 * The signed-in person's account menu: their avatar opens the influence's Menu, headed with their name and email, then
 * the rows given, a theme choice and sign out.
 */
export function UserMenu({
  name,
  email,
  src,
  children,
  theme,
  onThemeChange,
  onSignOut,
  signOutLabel = "Sign out",
  themeLabel = "Theme",
  themeLabels,
  side = "bottom",
  align = "end",
  className,
}: UserMenuProps) {
  const { container } = useSansa();
  const words = { ...THEMES, ...themeLabels };
  return (
    <BaseMenu.Root>
      <BaseMenu.Trigger className={cx("sui-usermenu", className)}>
        <Avatar name={name} src={src} aria-hidden="true" />
        <span style={visuallyHidden}>Account: {name}</span>
      </BaseMenu.Trigger>
      <BaseMenu.Portal container={container}>
        <BaseMenu.Positioner className="sui-menu-positioner" side={side} align={align} sideOffset={6} collisionPadding={8}>
          <BaseMenu.Popup className="sui-menu">
            <BaseMenu.Group>
              <BaseMenu.GroupLabel className="sui-usermenu-header">
                <span className="sui-usermenu-avatar">
                  <Avatar name={name} src={src} aria-hidden="true" />
                </span>
                <span className="sui-usermenu-who">
                  <span className="sui-usermenu-name">{name}</span>
                  <span className="sui-usermenu-email">{email}</span>
                </span>
              </BaseMenu.GroupLabel>
              {children != null && <MenuSeparator />}
              {children}
            </BaseMenu.Group>
            {theme != null && onThemeChange && (
              <>
                <MenuSeparator />
                <BaseMenu.RadioGroup value={theme} onValueChange={(v) => onThemeChange(v as ThemeChoice)}>
                  <BaseMenu.GroupLabel className="sui-menu-label">{themeLabel}</BaseMenu.GroupLabel>
                  {(Object.keys(THEMES) as ThemeChoice[]).map((t) => (
                    <BaseMenu.RadioItem key={t} value={t} className="sui-menu-item" closeOnClick={false}>
                      <span className="sui-menu-text">{words[t]}</span>
                      <BaseMenu.RadioItemIndicator className="sui-usermenu-check" keepMounted>
                        <CheckIcon />
                      </BaseMenu.RadioItemIndicator>
                    </BaseMenu.RadioItem>
                  ))}
                </BaseMenu.RadioGroup>
              </>
            )}
            {onSignOut && (
              <>
                <MenuSeparator />
                <MenuItem onClick={onSignOut}>{signOutLabel}</MenuItem>
              </>
            )}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  );
}
