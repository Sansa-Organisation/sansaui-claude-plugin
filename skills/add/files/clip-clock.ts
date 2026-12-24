"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * One clock for everything that plays. The video player hands it to whatever lies on the picture, so captions, names and
 * comments draw exactly the moment on screen. The same pieces also take a plain `time`, for a stream or for filming
 * frame by frame.
 */
export interface ClipClock {
  /** Seconds from the start. */
  now: () => number;
  /** 0 until it is known. */
  length: () => number;
  playing: () => boolean;
  /** Called with the time on every frame while it plays, and after every jump. Returns how to stop listening. */
  listen: (fn: (seconds: number) => void) => () => void;
  seek: (seconds: number) => void;
  play: () => void;
  pause: () => void;
}

/** The clock, and who shows the words: a caption piece laid over the picture takes over from the player's own line. */
export interface ClipStage extends ClipClock {
  captionsOn: boolean;
  /** Says that something else shows the captions. Returns how to give them back. */
  takeCaptions: () => () => void;
}

export const ClipContext = createContext<ClipStage | null>(null);

/** The clock of the player this lies in, or null outside of one. */
export const useClip = () => useContext(ClipContext);

const useIsoLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Calls `draw` with the moment to show: the given `time`, or else the player's. `draw` changes the page directly, so
 * nothing renders on every frame. It also runs after each render, when what it draws on may have changed.
 */
export function useMoment(time: number | undefined, draw: (seconds: number) => void) {
  const clip = useClip(), latest = useRef(draw);
  latest.current = draw;
  useIsoLayout(() => latest.current(time ?? clip?.now() ?? 0));
  const listen = clip?.listen, given = time !== undefined;
  useEffect(() => (listen && !given ? listen((t) => latest.current(t)) : undefined), [listen, given]);
}

/** A value worked out from the moment on screen; renders again only when it changes. Good for the line or the name that shows now. */
export function useAtMoment<T>(time: number | undefined, pick: (seconds: number) => T): T {
  const clip = useClip(), [, again] = useState(0), latest = useRef(pick), shown = useRef<T>(undefined as T);
  latest.current = pick;
  shown.current = pick(time ?? clip?.now() ?? 0);
  const listen = clip?.listen, given = time !== undefined;
  useEffect(() => {
    if (!listen || given) return;
    return listen((t) => {
      if (!Object.is(latest.current(t), shown.current)) again((n) => n + 1);
    });
  }, [listen, given]);
  return shown.current;
}
