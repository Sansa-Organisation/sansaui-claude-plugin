"use client";

import { useEffect, useSyncExternalStore } from "react";

const listen = (on: () => void) => {
  window.addEventListener("hashchange", on);
  return () => window.removeEventListener("hashchange", on);
};
/** The address of a page: to("pricing") is "#/pricing", to("post", "retries") is "#/post/retries". */
export const to = (view: string, item?: string) => `#/${view}${item ? `/${item}` : ""}`;

/** A name out of an address, where the browser writes "é" as "%C3%A9". */
const plain = (part: string | undefined) => {
  try {
    return part && decodeURIComponent(part);
  } catch {
    return part;
  }
};

/**
 * Several pages in one template, kept in the address after the #, so links, Back and reload all work without a router.
 * The first name is the home page. A plain "#features" link belongs to the home page and scrolls to that section.
 * In your app, make each page a route and replace `to("pricing")` with its address.
 */
export function useView<const V extends readonly string[]>(views: V): { view: V[number]; item?: string } {
  const hash = useSyncExternalStore(listen, () => window.location.hash, () => "");
  const [, name, item] = (/^#\/([^/]+)(?:\/([^/]+))?$/.exec(hash) ?? []).map(plain);
  const view: V[number] = name && views.includes(name) ? name : views[0]!;
  useEffect(() => {
    if (!hash || hash === "#main") return;
    if (hash.startsWith("#/") || hash === "#top") window.scrollTo({ top: 0, behavior: "instant" });
    else document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);
  return { view, item };
}
