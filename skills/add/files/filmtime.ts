"use client";

import { useSyncExternalStore } from "react";

type Seek = CustomEvent<{ time?: number }>;
let time: number | undefined;
const read = () => (time ??= typeof window === "undefined" ? undefined : (window as { __hfThreeTime?: number }).__hfThreeTime);
const subscribe = (onChange: () => void) => {
  const seek = (e: Event) => {
    time = Number((e as Seek).detail?.time) || 0;
    onChange();
  };
  window.addEventListener("hf-seek", seek);
  return () => window.removeEventListener("hf-seek", seek);
};

/**
 * The moment to show while the page is being filmed or photographed, in seconds. Undefined the rest of the time, so a
 * piece runs on its own clock: <StreamScene time={useFilmTime()} />. `npx sansaui still` sets it, and so does HyperFrames.
 */
export function useFilmTime(): number | undefined {
  return useSyncExternalStore(subscribe, read, () => undefined);
}
