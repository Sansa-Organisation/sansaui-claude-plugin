"use client";

import { type ReactNode, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { cx } from "./lib";
import { Button } from "./button";
import { CloseIcon, GlobeIcon } from "./icon-set";
import { addressParts, findLinks, safePicture, webAddress } from "./linkpreview-model";
import { useReducedMotion } from "./reduced-motion";
import { Skeleton } from "./skeleton";
import { announce } from "./swap";
import { Textarea, type TextareaProps } from "./textarea";
import { useControlled } from "./tree";

/** What a page says about itself. Your server reads it; the browser may not read other sites. */
export interface LinkInfo {
  title: string;
  description?: string;
  /** What the site calls itself. The real address is always shown beside it. */
  site?: string;
  /** Address of the page's picture. */
  image?: string;
  /** What the picture shows. Leave it out when the title says enough. */
  imageAlt?: string;
}

export interface LinkPreviewProps {
  /** The address, starting with http:// or https://. */
  url: string;
  /** What is known about the page already. With it nothing is loaded. */
  info?: LinkInfo | null;
  /** Gets what the page says about itself, from your server. Null when it says nothing. Reject or throw when it fails. */
  load?: (url: string, signal: AbortSignal) => Promise<LinkInfo | null> | LinkInfo | null;
  /** Shows a Remove button. Called when the card has folded away; move the focus somewhere useful. */
  onRemove?: () => void;
  /** A small picture beside the text, for chats and lists. */
  compact?: boolean;
  className?: string;
}

type State = { at: "loading" } | { at: "failed" } | { at: "ready"; info: LinkInfo | null; still: boolean };

/** A piece of paper that opens downward from the edge above it. */
function Fold({ still, children }: { still: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), page = useRef<HTMLDivElement>(null), shade = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const quiet = useRef(still || reduced);
  useLayoutEffect(() => {
    const el = box.current;
    if (quiet.current || !el || typeof el.animate !== "function") return;
    const time: KeyframeAnimationOptions = { duration: 420, easing: "cubic-bezier(0.2, 0.9, 0.25, 1)", fill: "backwards" };
    const all = [
      el.animate([{ height: "0px" }, { height: `${el.offsetHeight}px` }], time),
      page.current!.animate([{ transform: "rotateX(-88deg)" }, { transform: "rotateX(6deg)", offset: 0.72 }, { transform: "rotateX(0deg)" }], time),
      shade.current!.animate([{ opacity: 0.32 }, { opacity: 0 }], time),
    ];
    return () => all.forEach((a) => a.cancel());
  }, []);
  return (
    <div ref={box} className="sui-surfaces-link-fold">
      <div ref={page} className="sui-surfaces-link-page">
        {children}
        <span ref={shade} className="sui-surfaces-link-shade" />
      </div>
    </div>
  );
}

/**
 * What a link leads to. It starts as the address itself and unfolds out of that line like a letter: first the title and
 * a few words, then the picture when that has arrived. A page without a picture, a page that says nothing about itself
 * and a page that could not be read each have their own calm state, and the link works in all of them.
 *
 * Your app gets the page's words through `load`. The card always shows the real address, because what a page says about
 * itself may be anything. To find links in what somebody types and show their cards, use LinkPreviewField.
 */
export function LinkPreview({ url, info, load, onRemove, compact, className }: LinkPreviewProps) {
  const id = useId();
  const [state, setState] = useState<State>(info !== undefined ? { at: "ready", info, still: true } : load ? { at: "loading" } : { at: "ready", info: null, still: true });
  const [again, setAgain] = useState(0);
  const [picture, setPicture] = useState<{ src: string; ok: boolean } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const loader = useRef(load);
  loader.current = load;
  const { host, path } = addressParts(url), href = webAddress(url)?.href;

  useEffect(() => {
    if (info !== undefined) return setState({ at: "ready", info, still: true });
    if (!loader.current) return;
    const stop = new AbortController();
    setState({ at: "loading" });
    void (async () => loader.current!(url, stop.signal))().then(
      (found) => {
        if (stop.signal.aborted) return;
        setState({ at: "ready", info: found?.title ? found : null, still: false });
        announce(found?.title ? `Preview of ${host}: ${found.title}` : `${host} has no preview`);
      },
      () => {
        if (stop.signal.aborted) return;
        setState({ at: "failed" });
        announce(`The preview of ${host} could not be loaded`);
      },
    );
    return () => stop.abort();
  }, [url, info, again, host]);

  const page = state.at === "ready" ? state.info : null, src = safePicture(page?.image);
  // The picture opens when it is there. One that never comes is simply not part of the card.
  useEffect(() => {
    if (!src) return;
    const img = new Image();
    let here = true;
    img.onload = () => here && setPicture({ src, ok: true });
    img.onerror = () => here && setPicture({ src, ok: false });
    img.src = src;
    return () => void (here = false);
  }, [src]);
  const seen = src && picture?.src === src && picture.ok;

  const remove = () => {
    const el = root.current;
    if (!onRemove) return;
    if (!el || typeof el.animate !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return onRemove();
    el.animate([{ height: `${el.offsetHeight}px`, opacity: 1 }, { height: "0px", opacity: 0 }], { duration: 180, easing: "ease-in", fill: "forwards" }).finished.then(onRemove, onRemove);
  };

  const image = seen && <img src={src} alt={page?.imageAlt ?? ""} draggable={false} />;
  return (
    <div ref={root} tabIndex={-1} className={cx("sui-surfaces", "sui-surfaces-link", className)} aria-busy={state.at === "loading" || undefined}>
      {/* One link over the whole card, named by the title once there is one. */}
      {href && <a className="sui-surfaces-link-cover" href={href} target="_blank" rel="noreferrer noopener" aria-labelledby={page ? `${id}-t` : `${id}-a`} aria-describedby={page ? `${id}-a` : undefined} />}
      <div className="sui-surfaces-link-line">
        <span className="sui-surfaces-link-globe">
          <GlobeIcon />
        </span>
        <span id={`${id}-a`} className="sui-surfaces-link-address" dir="ltr">
          <span className="sui-surfaces-link-host">{host}</span>
          <span className="sui-surfaces-link-path">{path}</span>
        </span>
        {onRemove && (
          <span className="sui-surfaces-link-tools">
            <Button variant="ghost" size="sm" iconOnly aria-label={`Remove the preview of ${host}`} onClick={remove}>
              <CloseIcon />
            </Button>
          </span>
        )}
      </div>
      {state.at === "loading" && (
        <div className="sui-surfaces-link-wait">
          <span className="sui-surfaces-hidden">Loading the preview</span>
          <Skeleton shape="rect" height={3} />
        </div>
      )}
      {state.at === "failed" && (
        <div className="sui-surfaces-link-words">
          <p className="sui-surfaces-note">The preview could not be loaded. The link still works.</p>
          <span className="sui-surfaces-link-tools">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                root.current?.focus({ preventScroll: true });
                setAgain(again + 1);
              }}
            >
              Try again
            </Button>
          </span>
        </div>
      )}
      {page && state.at === "ready" && (
        <Fold key={`${url}|${again}`} still={state.still}>
          <div className="sui-surfaces-link-words">
            <div className="sui-surfaces-stack sui-surfaces-grow" dir="auto">
              {page.site && <span className="sui-surfaces-note">{page.site}</span>}
              <span id={`${id}-t`} className="sui-surfaces-strong">
                {page.title}
              </span>
              {page.description && <p className="sui-surfaces-link-about">{page.description}</p>}
            </div>
            {compact && image && <span className="sui-surfaces-link-small">{image}</span>}
          </div>
        </Fold>
      )}
      {!compact && image && state.at === "ready" && (
        <Fold key={src} still={state.still}>
          <div className="sui-surfaces-link-picture">{image}</div>
        </Fold>
      )}
    </div>
  );
}

export interface LinkPreviewFieldProps extends Omit<TextareaProps, "onChange"> {
  /** Gets what a page says about itself, from your server. See LinkPreview. */
  load: NonNullable<LinkPreviewProps["load"]>;
  /** How many links get a card. Default 3. */
  maxLinks?: number;
  /** Small pictures beside the text. */
  compact?: boolean;
  /** The addresses that have a card now: found in the text and not removed. Send them with the message. */
  onLinksChange?: (links: string[]) => void;
}

/**
 * A text field that notices the links in it. Paste an address and its card unfolds below; typed ones wait until the
 * typing pauses. Remove a card and the text stays as it is; take the address out of the text and its card goes too.
 */
export function LinkPreviewField({ load, maxLinks = 3, compact, onLinksChange, value: valueProp, defaultValue = "", onValueChange, className, ...field }: LinkPreviewFieldProps) {
  const [text, setText] = useControlled(valueProp, defaultValue, onValueChange);
  const [links, setLinks] = useState(() => findLinks(text));
  const [gone, setGone] = useState<string[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const pasted = useRef(false);
  const known = useRef(new Map<string, LinkInfo | null>());

  useEffect(() => {
    const read = () => {
      pasted.current = false;
      const now = findLinks(text);
      setLinks((was) => (was.join("\n") === now.join("\n") ? was : now));
      // An address that left the text may come back with its card.
      setGone((g) => (g.every((l) => now.includes(l)) ? g : g.filter((l) => now.includes(l))));
    };
    const t = setTimeout(read, pasted.current ? 0 : 600);
    return () => clearTimeout(t);
  }, [text]);

  const all = links.filter((l) => !gone.includes(l)), shown = all.slice(0, maxLinks), key = shown.join("\n");
  const tell = useRef(onLinksChange);
  tell.current = onLinksChange;
  useEffect(() => tell.current?.(key ? key.split("\n") : []), [key]);

  const once = useCallback(
    async (url: string, signal: AbortSignal) => {
      if (known.current.has(url)) return known.current.get(url)!;
      const info = await load(url, signal);
      known.current.set(url, info);
      return info;
    },
    [load],
  );

  return (
    <div ref={root} className={cx("sui-surfaces", "sui-surfaces-link-field", className)}>
      <Textarea
        {...field}
        value={text}
        onValueChange={setText}
        onPaste={(e) => {
          pasted.current = true;
          field.onPaste?.(e);
        }}
      />
      {shown.length > 0 && (
        <ul className="sui-surfaces-link-list" aria-label="Link previews">
          {shown.map((url) => (
            <li key={url}>
              <LinkPreview
                url={url}
                load={once}
                compact={compact}
                onRemove={() => {
                  setGone((g) => [...g, url]);
                  root.current?.querySelector("textarea")?.focus();
                  announce("Preview removed. The link stays in the text.");
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {all.length > maxLinks && <p className="sui-surfaces-note">{all.length - maxLinks === 1 ? "1 more link has" : `${all.length - maxLinks} more links have`} no card.</p>}
    </div>
  );
}
