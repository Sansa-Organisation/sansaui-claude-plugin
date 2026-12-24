"use client";

import { useSyncExternalStore } from "react";

/** Whether a media query matches, kept in sync as the window changes. False on the server. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Below this width a side drawer becomes a bottom sheet, as phones present them. */
export const PHONE_QUERY = "(max-width: 640px)";
