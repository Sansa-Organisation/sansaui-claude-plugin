"use client";

import { DirectionProvider, type TextDirection } from "@base-ui/react/direction-provider";
import { Toast } from "@base-ui/react/toast";
import { Tooltip } from "@base-ui/react/tooltip";
import { type InfluenceBehavior, type InfluenceId, influences, type Platform } from "./lib";
import { createContext, type CSSProperties, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { isRtl } from "./direction";
import { defaultLocale, numberFormats } from "./locale";
import { ToastViewport } from "./toast";

interface SansaContext {
  influence: InfluenceId;
  platform: Platform;
  behavior: InfluenceBehavior;
  /** Reading direction. Components that handle arrow keys or swipes read it here. */
  dir: TextDirection;
  /** The language numbers and dates are written in. */
  locale: string;
  /** Popups render here, inside the provider, so they keep its influence, platform and theme. */
  container: HTMLElement | null;
}

const Context = createContext<SansaContext>({ influence: "sansa", platform: "web", behavior: {}, dir: "ltr", locale: defaultLocale, container: null });
export const useSansa = () => useContext(Context);
/** The reading direction SansaUI lays out in, "ltr" or "rtl". */
export const useDir = () => useContext(Context).dir;
/** The locale numbers and dates are written in: a component's own `locale` prop, or the one given to SansaUI. */
export const useLocale = (own?: string) => {
  const { locale } = useContext(Context);
  return own ?? locale;
};
/** A chart's number format: its own `format` prop, or the locale's, in full under 10,000 and compact above. */
export const useNumberFormat = (own?: (v: number) => string) => {
  const locale = useLocale();
  return own ?? numberFormats(locale).auto;
};
/** A number with at most one decimal in the locale, for shares and percentages. */
export const useDecimal = () => numberFormats(useLocale()).decimal;

/** The platform the page runs on, for touch targets and platform tuning. Falls back to web. */
export function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "web";
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  if (/Macintosh|Mac OS X/.test(ua)) return "macos";
  if (/Windows/.test(ua)) return "windows";
  return "web";
}

export interface SansaUIProps {
  /** The design language. One per product is the recommended setup. */
  influence?: InfluenceId;
  /** "auto" reads the device; pass one to preview another platform. */
  platform?: Platform | "auto";
  /** Force light or dark; leave unset to follow the system. */
  theme?: "light" | "dark";
  /**
   * Reading direction: "rtl" for Arabic, Hebrew and other right-to-left languages. Sets the `dir` attribute too. Leave
   * unset to follow the page's own direction.
   */
  dir?: TextDirection;
  /**
   * The language numbers and dates are written in, such as "sv-SE". Defaults to "en-US", the language of the built-in
   * labels. It is never read from the browser, so a page looks the same rendered on the server and in the browser.
   */
  locale?: string;
  className?: string;
  children: ReactNode;
}

/**
 * Sets the influence, platform, theme and reading direction for everything inside, including menus, dialogs and toasts.
 * <SansaUI influence="fluent" platform="auto" dir="rtl">…</SansaUI>
 */
export function SansaUI({ influence = "sansa", platform = "auto", theme, dir, locale = defaultLocale, className, children }: SansaUIProps) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [detected, setDetected] = useState<Platform>("web");
  useEffect(() => setDetected(detectPlatform()), []);
  // Without a `dir` prop the direction comes from the page (`<html dir="rtl">` or CSS), read once mounted.
  const [inherited, setInherited] = useState<TextDirection>("ltr");
  useEffect(() => {
    if (!dir && container?.parentElement) setInherited(isRtl(container.parentElement) ? "rtl" : "ltr");
  }, [dir, container]);
  const direction = dir ?? inherited;
  const resolved = platform === "auto" ? detected : platform;
  const value = useMemo(() => ({ influence, platform: resolved, behavior: influences[influence].behavior ?? {}, dir: direction, locale, container }), [influence, resolved, direction, locale, container]);
  // --sui-dir is 1 or -1, for the few styles that cannot be written logically: a slide offset, a mirrored shadow.
  return (
    <div className={className ? `sui-root ${className}` : "sui-root"} data-influence={influence} data-platform={resolved} data-theme={theme} dir={dir} style={{ "--sui-dir": direction === "rtl" ? -1 : 1 } as CSSProperties}>
      <Context.Provider value={value}>
        <DirectionProvider direction={direction}>
          <Tooltip.Provider delay={value.behavior.tooltipDelay ?? 500}>
            <Toast.Provider>
              {children}
              <ToastViewport />
            </Toast.Provider>
          </Tooltip.Provider>
        </DirectionProvider>
      </Context.Provider>
      <div ref={setContainer} className="sui-portal" />
    </div>
  );
}
