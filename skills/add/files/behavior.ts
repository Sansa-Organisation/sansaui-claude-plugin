"use client";

import type { InfluenceBehavior } from "./lib";

/**
 * Every behavior setting with the value used when an influence leaves it out. Components read
 * `behavior.x ?? behaviorDefaults.x`, so this is the one place to read them. Every built-in influence states each
 * setting (a test checks it); these defaults are for influences made outside the library.
 */
export const behaviorDefaults: Required<InfluenceBehavior> = {
  selectOverTrigger: false,
  tooltipDelay: 500,
  badgeAppearance: "soft",
  hoverCardDelay: { open: 600, close: 300 },
  copyResetDelay: 2000,
  confirmButtons: "default",
  calendarPicker: "months",
  calendarYearPage: "decade",
  sortCycle: "three-state",
  swipeFullThreshold: 0,
};
