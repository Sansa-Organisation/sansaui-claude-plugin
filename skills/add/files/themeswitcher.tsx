"use client";

import { MonitorIcon, MoonIcon, SunIcon } from "./icon-set";
import { ToggleGroup } from "./segmented";

export type ThemeChoice = "light" | "dark" | "system";

export interface ThemeSwitcherProps {
  /** Controlled choice. */
  value?: ThemeChoice;
  defaultValue?: ThemeChoice;
  /** Called with the new choice; the app applies the theme (for example SansaUI's theme prop). */
  onChange?: (value: ThemeChoice) => void;
  /** Shows the words beside the icons. Without them the icons carry the words as their names. */
  showLabels?: boolean;
  labels?: Partial<Record<ThemeChoice, string>>;
  /** The group's name. */
  "aria-label"?: string;
  className?: string;
}

const LABELS: Record<ThemeChoice, string> = { light: "Light", dark: "Dark", system: "System" };
const ICONS = { light: <SunIcon />, dark: <MoonIcon />, system: <MonitorIcon /> };

/**
 * Light, dark or follow the system, as one segmented control of icons. It only reports the choice; applying it is
 * the app's job. No design system ships one, so it is the influence's own segmented control (ToggleGroup): one Tab
 * stop, arrow keys between the three, aria-pressed on the chosen one.
 */
export function ThemeSwitcher({ value, defaultValue = "system", onChange, showLabels = false, labels, "aria-label": label = "Theme", className }: ThemeSwitcherProps) {
  const words = { ...LABELS, ...labels };
  const items = (["light", "dark", "system"] as const).map((key) => ({
    value: key,
    icon: ICONS[key],
    label: showLabels ? words[key] : null,
    "aria-label": showLabels ? undefined : words[key],
  }));
  return (
    <ToggleGroup
      className={className}
      aria-label={label}
      items={items}
      value={value === undefined ? undefined : [value]}
      defaultValue={[defaultValue]}
      onValueChange={(next) => {
        const choice = next[0] as ThemeChoice | undefined;
        if (choice) onChange?.(choice);
      }}
    />
  );
}
