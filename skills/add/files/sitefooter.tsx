"use client";

import { type CSSProperties, type FormEvent, type ReactNode, useId, useState } from "react";
import { type ActionResult, settle } from "./action-result";
import { cx } from "./lib";
import { Button } from "./button";
import { Field, Input } from "./field";
import { ExternalIcon } from "./icon-set";
import { linkElement, type RenderLink } from "./render-link";
import { type ThemeChoice, ThemeSwitcher } from "./themeswitcher";

export interface FooterLink {
  label: string;
  href: string;
  /** Opens in a new tab, and says so. */
  external?: boolean;
}

export interface FooterColumn {
  title: string;
  links: FooterLink[];
}

export interface FooterSocialLink {
  /** The link's name: "Northwind on GitHub". */
  label: string;
  href: string;
  icon: ReactNode;
}

export interface SiteFooterProps {
  /** Your mark, your name, or both. */
  brand: ReactNode;
  /** A line under the brand. */
  tagline?: ReactNode;
  /** Columns of links. Leave them out for a small footer: the brand and the last row. */
  columns?: FooterColumn[];
  /** Links shown as icons under the brand. */
  social?: FooterSocialLink[];
  /** Shows the newsletter field. Return a string to show it as an error, or throw. */
  onSubscribe?: (email: string) => ActionResult;
  newsletterTitle?: string;
  newsletterText?: ReactNode;
  /** The theme switch; leave out `onThemeChange` to hide it. */
  theme?: ThemeChoice;
  onThemeChange?: (theme: ThemeChoice) => void;
  /** The small print: "© 2026 Acme, Inc." */
  legal?: ReactNode;
  /** Links in the last row: privacy, terms. */
  legalLinks?: FooterLink[];
  /** The width of your page's content without the space at its sides, so the footer lines up with it. Default 1200. */
  maxWidth?: number | string;
  /** The space at the sides of your page, when it isn't the default 16px on a phone and 24px on a wide screen. */
  gutter?: number | string;
  /** Name of the link columns' nav. Default "Footer". */
  navLabel?: string;
  /** Your router's link for every link that isn't external: an element such as `<NextLink href="" />`, or a function that gets the link's props. Each link's own href is filled in. */
  renderLink?: RenderLink;
  className?: string;
}

const size = (v?: number | string) => (typeof v === "number" ? `${v}px` : v);
const emailOk = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

/**
 * The bottom of a website: the brand, columns of links, and a last row with the small print, legal links and a light,
 * dark or system theme switch. Columns wrap by width, two beside each other on a phone.
 */
export function SiteFooter({
  brand, tagline, columns = [], social, onSubscribe, newsletterTitle = "Stay in the loop", newsletterText = "One email a month about what shipped. Unsubscribe any time.",
  theme, onThemeChange, legal, legalLinks, maxWidth, gutter, navLabel = "Footer", renderLink, className,
}: SiteFooterProps) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const v = email.trim();
    if (!emailOk(v)) {
      setError("Enter an email address like name@example.com.");
      return;
    }
    setError(null);
    setBusy(true);
    const problem = await settle(() => onSubscribe?.(v), "That didn't work. Try again in a moment.");
    setBusy(false);
    if (problem) setError(problem);
    else {
      setDone(`Subscribed ${v}. Check your inbox to confirm.`);
      setEmail("");
    }
  };

  const link = (l: FooterLink) =>
    l.external ? (
      <a className="sui-sitefooter-link" href={l.href} target="_blank" rel="noopener noreferrer">
        {l.label}
        <ExternalIcon size={14} role="img" aria-hidden={undefined} aria-label="opens in a new tab" />
      </a>
    ) : (
      linkElement({ className: "sui-sitefooter-link", href: l.href, children: l.label }, renderLink)
    );

  return (
    <footer className={cx("sui-sitefooter", className)} style={{ "--sui-sitefooter-max-width": size(maxWidth), "--_gutter": size(gutter) } as CSSProperties}>
      <div className="sui-sitefooter-inner">
        <div className="sui-sitefooter-top">
          <div className="sui-sitefooter-brand">
            <div className="sui-sitefooter-name">{brand}</div>
            {tagline != null && <p className="sui-sitefooter-text">{tagline}</p>}
            {!!social?.length && (
              <ul className="sui-sitefooter-social">
                {social.map((s) => (
                  <li key={s.href}>
                    <a className="sui-sitefooter-social-link" href={s.href} aria-label={s.label}>
                      {s.icon}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {onSubscribe && (
              <section className="sui-sitefooter-news" aria-labelledby={`${id}-news`}>
                <h2 id={`${id}-news`} className="sui-sitefooter-heading">
                  {newsletterTitle}
                </h2>
                {newsletterText != null && <p className="sui-sitefooter-text">{newsletterText}</p>}
                <form onSubmit={submit} noValidate>
                  <Field label="Email" invalid={!!error} error={error ?? undefined}>
                    <div className="sui-sitefooter-news-form">
                      <div className="sui-sitefooter-news-field">
                        <Input
                          type="email"
                          name="email"
                          autoComplete="email"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.currentTarget.value);
                            if (error) setError(null);
                          }}
                        />
                      </div>
                      {/* Never disabled, so the keyboard's place isn't lost while it sends. */}
                      <Button type="submit" variant="secondary" aria-disabled={busy || undefined}>
                        {busy ? "Subscribing…" : "Subscribe"}
                      </Button>
                    </div>
                  </Field>
                </form>
                <p className="sui-sitefooter-status" role="status">
                  {done}
                </p>
              </section>
            )}
          </div>
          {columns.length > 0 && (
            <nav className="sui-sitefooter-cols" aria-label={navLabel}>
              {columns.map((c, i) => (
                <div key={c.title} className="sui-sitefooter-col">
                  <h2 id={`${id}-${i}`} className="sui-sitefooter-heading">
                    {c.title}
                  </h2>
                  <ul className="sui-sitefooter-links" aria-labelledby={`${id}-${i}`}>
                    {c.links.map((l) => (
                      <li key={l.label}>{link(l)}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          )}
        </div>
        {(legal != null || !!legalLinks?.length || onThemeChange) && (
          <div className="sui-sitefooter-bottom">
            <div className="sui-sitefooter-legal">
              {legal != null && <span>{legal}</span>}
              {legalLinks?.map((l) => <span key={l.label}>{link(l)}</span>)}
            </div>
            {onThemeChange && <ThemeSwitcher value={theme} onChange={onThemeChange} aria-label="Theme" />}
          </div>
        )}
      </div>
    </footer>
  );
}
