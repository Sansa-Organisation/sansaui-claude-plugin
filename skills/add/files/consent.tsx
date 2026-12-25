"use client";

import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { type ReactNode, type Ref, useEffect, useId, useRef, useState } from "react";
import { cx } from "./lib";
import { Button } from "./button";
import { handOffFocus } from "./next-focus";
import { useSansa } from "./provider";
import { Switch } from "./switch";

export interface ConsentCategory {
  id: string;
  label: ReactNode;
  description?: ReactNode;
  /** The site cannot work without it: shown on and locked. */
  required?: boolean;
  /** Its switch's starting position when customizing. Optional categories start off unless this says otherwise. */
  defaultChecked?: boolean;
}

export interface CookieConsentProps {
  categories: ConsentCategory[];
  /** Called once with every category's choice. Set cookies or load scripts from here; SansaUI tracks nothing. */
  onDecide: (choices: Record<string, boolean>) => void;
  /** A banner leaves the page usable; a dialog holds focus until a choice is made. */
  mode?: "banner" | "dialog";
  /** Fixed to the foot of the window, or in the flow of the page (a settings page). Banners only. */
  placement?: "bottom" | "inline";
  title?: ReactNode;
  /** The explanation, usually with a link to the cookie policy. */
  children?: ReactNode;
  acceptLabel?: ReactNode;
  rejectLabel?: ReactNode;
  customizeLabel?: ReactNode;
  saveLabel?: ReactNode;
  backLabel?: ReactNode;
  requiredLabel?: ReactNode;
  className?: string;
}

/**
 * Asks which optional cookies are allowed. Accept all and reject all are the same kind of button, side by side, so
 * refusing is as easy as accepting.
 */
export function CookieConsent({
  categories,
  onDecide,
  mode = "banner",
  placement = "bottom",
  title = "Cookies on this site",
  children,
  acceptLabel = "Accept all",
  rejectLabel = "Reject all",
  customizeLabel = "Customize",
  saveLabel = "Save choices",
  backLabel = "Back",
  requiredLabel = "Always on",
  className,
}: CookieConsentProps) {
  const { container } = useSansa();
  const [done, setDone] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [choices, setChoices] = useState<Record<string, boolean>>(() => Object.fromEntries(categories.map((c) => [c.id, !!(c.required || c.defaultChecked)])));
  const rootRef = useRef<HTMLElement>(null);
  const customizeRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const wasCustomizing = useRef(false);
  const titleId = useId();
  const descId = useId();

  // Customize moves focus into the list; Back returns it to Customize.
  useEffect(() => {
    if (customizing) listRef.current?.querySelector<HTMLElement>("button:not([disabled]), [role=switch]:not([data-disabled])")?.focus();
    else if (wasCustomizing.current) customizeRef.current?.focus();
    wasCustomizing.current = customizing;
  }, [customizing]);

  // Toasts rest above a notice fixed to the foot of the window, where their columns meet, so neither covers the other's buttons.
  const atFoot = !done && mode === "banner" && placement === "bottom";
  useEffect(() => {
    const el = rootRef.current;
    if (!atFoot || !el) return;
    const page = document.documentElement;
    const measure = () => {
      const own = el.getBoundingClientRect();
      const toasts = document.querySelector(".sui-toast-viewport")?.getBoundingClientRect();
      const meet = !toasts || (toasts.left < own.right && toasts.right > own.left);
      page.style.setProperty("--sui-foot", meet ? `${Math.ceil(window.innerHeight - own.top)}px` : "0px");
    };
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", measure);
      page.style.removeProperty("--sui-foot");
    };
  }, [atFoot]);

  if (done) return null;

  const decide = (all?: boolean) => {
    const result = Object.fromEntries(categories.map((c) => [c.id, c.required ? true : all === undefined ? !!choices[c.id] : all]));
    handOffFocus(rootRef.current);
    setDone(true);
    onDecide(result);
  };

  const Title = mode === "dialog" ? BaseDialog.Title : "h2";
  const Description = mode === "dialog" ? BaseDialog.Description : "div";

  const content = (
    <>
      <div className="sui-consent-body">
        <Title id={titleId} className="sui-consent-title">
          {title}
        </Title>
        {children != null && (
          <Description id={descId} className="sui-consent-description">
            {children}
          </Description>
        )}
      </div>
      {customizing && (
        <ul ref={listRef} className="sui-consent-categories" aria-label="Cookie categories">
          {categories.map((c) => {
            const labelId = `${titleId}-${c.id}`;
            const descriptionId = `${labelId}-d`;
            return (
              <li key={c.id} className="sui-consent-category">
                <div className="sui-consent-category-text">
                  <span id={labelId} className="sui-consent-category-label">
                    {c.label}
                  </span>
                  {(c.description != null || c.required) && (
                    <span id={descriptionId} className="sui-consent-category-description">
                      {c.required ? (
                        <>
                          {requiredLabel}
                          {c.description != null && <>. {c.description}</>}
                        </>
                      ) : (
                        c.description
                      )}
                    </span>
                  )}
                </div>
                <Switch
                  aria-labelledby={labelId}
                  aria-describedby={c.description != null || c.required ? descriptionId : undefined}
                  checked={!!choices[c.id]}
                  disabled={c.required}
                  onCheckedChange={(on) => setChoices((x) => ({ ...x, [c.id]: on }))}
                />
              </li>
            );
          })}
        </ul>
      )}
      <div className="sui-consent-actions">
        {customizing ? (
          <>
            <Button variant="ghost" onClick={() => setCustomizing(false)}>
              {backLabel}
            </Button>
            <div className="sui-consent-choices">
              <Button variant="secondary" style={{ flex: "1 1 auto" }} onClick={() => decide(false)}>
                {rejectLabel}
              </Button>
              <Button variant="secondary" style={{ flex: "1 1 auto" }} onClick={() => decide()}>
                {saveLabel}
              </Button>
            </div>
          </>
        ) : (
          <>
            <Button ref={customizeRef} variant="ghost" onClick={() => setCustomizing(true)}>
              {customizeLabel}
            </Button>
            <div className="sui-consent-choices">
              <Button variant="secondary" style={{ flex: "1 1 auto" }} onClick={() => decide(false)}>
                {rejectLabel}
              </Button>
              <Button variant="secondary" style={{ flex: "1 1 auto" }} onClick={() => decide(true)}>
                {acceptLabel}
              </Button>
            </div>
          </>
        )}
      </div>
    </>
  );

  if (mode === "dialog") {
    return (
      <BaseDialog.Root open disablePointerDismissal onOpenChange={() => {}}>
        <BaseDialog.Portal container={container}>
          <BaseDialog.Backdrop className="sui-dialog-backdrop" />
          <BaseDialog.Popup className={cx("sui-dialog", className)} ref={rootRef as Ref<HTMLDivElement>}>
            <div className="sui-consent" data-placement="dialog" data-customizing={customizing || undefined}>
              {content}
            </div>
          </BaseDialog.Popup>
        </BaseDialog.Portal>
      </BaseDialog.Root>
    );
  }

  return (
    <section
      ref={rootRef}
      className={cx("sui-consent", className)}
      data-placement={placement}
      data-customizing={customizing || undefined}
      aria-labelledby={titleId}
      aria-describedby={children != null ? descId : undefined}
    >
      {content}
    </section>
  );
}
