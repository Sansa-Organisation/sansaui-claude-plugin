// SansaUI helpers: the influence list, each influence's behavior, the click effects and cx().
// Generated from @sansaui/system by the SansaUI registry. Run `npx sansaui add lib --overwrite` to update it.

export const influenceIds = ["sansa", "cupertino", "material", "fluent", "carbon", "antd", "primer", "shadcn"] as const;
export type InfluenceId = (typeof influenceIds)[number];

export const platforms = ["web", "ios", "android", "macos", "windows"] as const;
export type Platform = (typeof platforms)[number];

export interface InfluenceBehavior {
  /** The select list opens over its trigger with the chosen row aligned to it, as macOS pop-up buttons do. */
  selectOverTrigger?: boolean;
  /** Milliseconds of hover before a tooltip opens. */
  tooltipDelay?: number;
  /** How a badge looks when no appearance is given: Fluent and shadcn fill it, Primer outlines it, the rest use a quiet fill. */
  badgeAppearance?: "soft" | "solid" | "outline";
  /**
   * Milliseconds of hover before a hover card opens, and after the pointer leaves before it closes. Fluent opens at
   * once and waits 500 to close, antd waits 100 both ways, Radix (shadcn) 700 and 300; the rest keep Base UI's 600 and 300.
   */
  hoverCardDelay?: { open: number; close: number };
  /** Milliseconds a copy button shows its check before it returns: Ant Design's copyable 3000; Carbon, Primer and shadcn 2000. */
  copyResetDelay?: number;
  /**
   * The buttons in a confirm popover: "text" for the text buttons of Material's rich tooltip; "default" for a
   * secondary Cancel and a primary confirm. A danger confirm is always the danger button.
   */
  confirmButtons?: "default" | "text";
  /**
   * What the calendar's title opens. "months": a month grid, whose year opens a year grid (Fluent's CalendarMonth and
   * CalendarYear, Ant Design's month and year panels). "years": a scrolling year list that returns to the days
   * (Material 3's date picker).
   */
  calendarPicker?: "months" | "years";
  /** The twelve years of a year grid: "decade" from the decade's first year (Fluent), "padded" with a year either side shown as outside (Ant Design). */
  calendarYearPage?: "decade" | "padded";
  /**
   * What pressing a sorted column's header again does. "three-state": ascending, descending, then unsorted (Ant
   * Design's sortDirections, Carbon's DataTable, MUI's sortingOrder, TanStack). "toggle": ascending and descending in
   * turn (Fluent's useTableSort, Primer's DataTable transition, AppKit's table view).
   */
  sortCycle?: "three-state" | "toggle";
  /**
   * Swipe actions: how far across the row, as a share of its width, a swipe runs the outermost action on release
   * (Apple Mail's full swipe; Android's ItemTouchHelper swipes at half the width). 0 turns full swipes off, as in
   * antd-mobile's SwipeAction.
   */
  swipeFullThreshold?: number;
}

/** What the components read from each influence. The look itself lives in the influence CSS. */
export const influences: Record<InfluenceId, { name: string; behavior: InfluenceBehavior }> = {
  sansa: {
    name: "Sansa",
    behavior: {
      tooltipDelay: 500,
      hoverCardDelay: {
        open: 600,
        close: 300
      },
      copyResetDelay: 2000,
      confirmButtons: "default",
      calendarPicker: "months",
      calendarYearPage: "decade",
      sortCycle: "three-state",
      swipeFullThreshold: 0.6
    }
  },
  cupertino: {
    name: "Cupertino",
    behavior: {
      selectOverTrigger: true,
      tooltipDelay: 800,
      hoverCardDelay: {
        open: 600,
        close: 300
      },
      copyResetDelay: 2000,
      confirmButtons: "default",
      calendarPicker: "months",
      calendarYearPage: "decade",
      sortCycle: "toggle",
      swipeFullThreshold: 0.6
    }
  },
  material: {
    name: "Material",
    behavior: {
      tooltipDelay: 500,
      hoverCardDelay: {
        open: 600,
        close: 300
      },
      copyResetDelay: 2000,
      confirmButtons: "text",
      calendarPicker: "years",
      calendarYearPage: "decade",
      sortCycle: "three-state",
      swipeFullThreshold: 0.5
    }
  },
  fluent: {
    name: "Fluent",
    behavior: {
      tooltipDelay: 250,
      badgeAppearance: "solid",
      hoverCardDelay: {
        open: 0,
        close: 500
      },
      copyResetDelay: 2000,
      confirmButtons: "default",
      calendarPicker: "months",
      calendarYearPage: "decade",
      sortCycle: "toggle",
      swipeFullThreshold: 0
    }
  },
  carbon: {
    name: "Carbon",
    behavior: {
      tooltipDelay: 100,
      hoverCardDelay: {
        open: 600,
        close: 300
      },
      copyResetDelay: 2000,
      confirmButtons: "default",
      calendarPicker: "months",
      calendarYearPage: "decade",
      sortCycle: "three-state",
      swipeFullThreshold: 0
    }
  },
  antd: {
    name: "Ant Design",
    behavior: {
      tooltipDelay: 100,
      hoverCardDelay: {
        open: 100,
        close: 100
      },
      copyResetDelay: 3000,
      confirmButtons: "default",
      calendarPicker: "months",
      calendarYearPage: "padded",
      sortCycle: "three-state",
      swipeFullThreshold: 0
    }
  },
  primer: {
    name: "Primer",
    behavior: {
      tooltipDelay: 50,
      badgeAppearance: "outline",
      hoverCardDelay: {
        open: 600,
        close: 300
      },
      copyResetDelay: 2000,
      confirmButtons: "default",
      calendarPicker: "months",
      calendarYearPage: "decade",
      sortCycle: "toggle",
      swipeFullThreshold: 0
    }
  },
  shadcn: {
    name: "shadcn",
    behavior: {
      tooltipDelay: 0,
      badgeAppearance: "solid",
      hoverCardDelay: {
        open: 700,
        close: 300
      },
      copyResetDelay: 2000,
      confirmButtons: "default",
      calendarPicker: "months",
      calendarYearPage: "decade",
      sortCycle: "three-state",
      swipeFullThreshold: 0
    }
  }
};

/** Joins class names, skipping empty and non-string parts. */
export const cx = (...parts: unknown[]) => parts.filter((p) => typeof p === "string" && p).join(" ");

/** Plays the active influence's click effect on a button. Call it from pointerdown. Does nothing when the effect is "none". */
export function playEffect(button: HTMLElement, event?: { clientX: number; clientY: number }): void {
  const effect = getComputedStyle(button).getPropertyValue("--sui-button-effect").trim();
  if (effect !== "ripple" && effect !== "wave") return;
  const el = document.createElement("span");
  if (effect === "ripple") {
    const r = button.getBoundingClientRect();
    const x = event ? event.clientX - r.left : r.width / 2;
    const y = event ? event.clientY - r.top : r.height / 2;
    // The circle must reach the farthest corner from the press point.
    const d = 2 * Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y));
    const host = document.createElement("span");
    host.className = "sui-effect";
    el.className = "sui-effect-ripple";
    el.style.cssText = `--_x:${x}px;--_y:${y}px;--_d:${d}px`;
    host.appendChild(el);
    button.appendChild(host);
    el.addEventListener("animationend", () => host.remove(), { once: true });
  } else {
    el.className = "sui-effect-wave";
    button.appendChild(el);
    el.addEventListener("animationend", (e) => e.animationName === "sui-wave-fade" && el.remove());
  }
}
