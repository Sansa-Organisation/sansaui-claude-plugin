"use client";

import { Menu as BaseMenu } from "@base-ui/react/menu";
import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import { type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactElement, type ReactNode, type Ref, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { cx } from "./lib";
import { ClipContext, type ClipStage } from "./clip-clock";
import { FullscreenExitIcon, FullscreenIcon, MutedIcon, PictureIcon, SpeedIcon, VolumeIcon, VolumeLowIcon } from "./clip-icons";
import { type Chapter, clipCommand, nextSpeed, plainCue, spanAt, spans, spokenTime, timecode, within } from "./clip-model";
import { CaptionsIcon, CheckIcon, PauseIcon, PlayIcon, RetryIcon } from "./icon-set";
import { prefersReducedMotion, readNumber } from "./motion";
import { useSansa } from "./provider";
import { useReducedMotion } from "./reduced-motion";
import { Slider } from "./slider";

export interface VideoSource {
  src: string;
  /** Such as "video/mp4", so the browser can skip what it can't play. */
  type?: string;
}

export interface VideoCaptions {
  /** The address of a WebVTT file. */
  src: string;
  /** Its name in the menu, in its own language: "English", "Svenska". */
  label: string;
  /** Its language, such as "en" or "sv". */
  lang: string;
}

export interface VideoPlayerHandle extends ClipStage {
  /** The browser's own element, for anything not covered here: a streaming library, statistics. */
  video: HTMLVideoElement | null;
}

export interface VideoPlayerProps {
  /** The address of the film, or several formats of the same film with the best first. */
  src: string | VideoSource[];
  /** What the film is called. Names the player for screen readers. */
  title: string;
  /** A picture to show before it plays. */
  poster?: string;
  /** The shape of the frame. Default "16 / 9". */
  aspectRatio?: string;
  /** "contain" shows the whole picture, "cover" fills the frame. Default "contain". */
  fit?: "contain" | "cover";
  /** Caption files, in the order they appear in the menu. */
  captions?: VideoCaptions[];
  /** The language shown from the start. Leave out to start without captions. */
  defaultCaptions?: string;
  /** Named parts. They cut the timeline, and their names show under the pointer. */
  chapters?: Chapter[];
  /** Speeds to choose from. Default 0.5 to 2. */
  speeds?: number[];
  /** Plays without sound once half of it is on screen, and pauses when it leaves. Not under reduced motion. */
  autoPlay?: boolean;
  /** Starts again when it ends. */
  loop?: boolean;
  defaultMuted?: boolean;
  /** Seconds to start from. */
  startAt?: number;
  /** "full", or "none" for a bare picture that still answers to keys and clicks. */
  controls?: "full" | "none";
  /** Shows exactly this moment and never plays by itself: for filming a page frame by frame, or for following another clock. */
  time?: number;
  /** Lies over the picture, under the controls: captions, a name, a drawing. Anything here can follow the film with useClip. */
  children?: ReactNode;
  /** Drawn along the timeline, whose width is the film's length: marks, comments. */
  onTimeline?: ReactNode;
  /** For films and caption files from another address that need permission to be read. */
  crossOrigin?: "anonymous" | "use-credentials";
  /** How much loads before it plays, as on a video element. */
  preload?: "none" | "metadata" | "auto";
  onPlayingChange?: (playing: boolean) => void;
  onTimeChange?: (seconds: number) => void;
  /** The film has played to its end. */
  onEnd?: () => void;
  ref?: Ref<VideoPlayerHandle>;
  className?: string;
  style?: CSSProperties;
}

type AppleVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

const HIDE = 2600;
const NONE: never[] = [];

/** The waiting ring. It turns under reduced motion too, only slower: a still ring looks like a picture. */
const turn = (el: HTMLElement | null) => void el?.animate({ rotate: ["0deg", "360deg"] }, { duration: prefersReducedMotion() ? 2400 : 900, iterations: Infinity });

/** A label for a button on the picture. It opens inside the player, so it also shows in full screen. */
function Tip({ content, inside, children }: { content: string; inside: HTMLElement | null; children: ReactElement<Record<string, unknown>> }) {
  return (
    <BaseTooltip.Root>
      <BaseTooltip.Trigger render={children} />
      <BaseTooltip.Portal container={inside}>
        <BaseTooltip.Positioner className="sui-tooltip-positioner" side="top" sideOffset={10} collisionPadding={8}>
          <BaseTooltip.Popup className="sui-tooltip">{content}</BaseTooltip.Popup>
        </BaseTooltip.Positioner>
      </BaseTooltip.Portal>
    </BaseTooltip.Root>
  );
}

/**
 * A film with its controls: chapters on the timeline, captions, speed, volume and full screen, all by keyboard too.
 * It wraps the browser's own video element, so any file or streaming library that works there works here.
 */
export function VideoPlayer({ src, title, poster, aspectRatio = "16 / 9", fit = "contain", captions = NONE, defaultCaptions, chapters, speeds = [0.5, 0.75, 1, 1.25, 1.5, 2], autoPlay = false, loop = false, defaultMuted = false, startAt = 0, controls = "full", time, children, onTimeline, crossOrigin, preload = "metadata", onPlayingChange, onTimeChange, onEnd, ref, className, style }: VideoPlayerProps) {
  const { container, influence } = useSansa(), reduce = useReducedMotion();
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const video = useRef<AppleVideo>(null), line = useRef<HTMLDivElement>(null), bubble = useRef<HTMLDivElement>(null), clockText = useRef<HTMLSpanElement>(null), fills = useRef<(HTMLSpanElement | null)[]>([]), knob = useRef<HTMLSpanElement>(null);
  const [playing, setPlaying] = useState(false), [begun, setBegun] = useState(startAt > 0), [ended, setEnded] = useState(false), [length, setLength] = useState(0), [volume, setVolume] = useState(1), [muted, setMuted] = useState(defaultMuted || autoPlay), [speed, setSpeed] = useState(1);
  const [captionsOn, setCaptionsOn] = useState(defaultCaptions !== undefined || captions.length === 0), [language, setLanguage] = useState(defaultCaptions ?? captions[0]?.lang ?? ""), [taken, setTaken] = useState(0), [words, setWords] = useState<string[]>([]);
  const [shown, setShown] = useState(true), [menu, setMenu] = useState(false), [full, setFull] = useState(false), [slow, setSlow] = useState(false), [failed, setFailed] = useState(false), [touch, setTouch] = useState(false), [note, setNote] = useState<string | null>(null), [pip, setPip] = useState(false), [wide, setWide] = useState(true), [low, setLow] = useState(false), [fits, setFits] = useState(false);
  const filming = time !== undefined, live = length === Infinity, parts = useMemo(() => spans(chapters, length), [chapters, length]);
  const lang = captionsOn ? language : "", files = captions.map((c) => `${c.lang} ${c.src}`).join("\n");

  // The clock. `drag` is where the hand holds the timeline: the picture follows when it can, the bar at once.
  const listeners = useRef(new Set<(t: number) => void>()), drag = useRef<number | null>(null), wasPlaying = useRef(false), calls = useRef({ onTimeChange, onPlayingChange, onEnd });
  calls.current = { onTimeChange, onPlayingChange, onEnd };
  const now = useCallback(() => drag.current ?? video.current?.currentTime ?? 0, []);
  const draw = useCallback(() => {
    const t = now(), all = video.current?.duration || 0;
    fills.current.forEach((el, i) => {
      const s = parts[i];
      if (el && s) el.style.transform = `scaleX(${Math.max(0, Math.min(1, (t - s.from) / (s.to - s.from)))})`;
    });
    if (knob.current && all > 0 && all !== Infinity) knob.current.style.left = `${(t / all) * 100}%`;
    if (clockText.current && clockText.current.textContent !== timecode(t)) clockText.current.textContent = timecode(t);
    const el = line.current, whole = Math.floor(t), said = `${whole} of ${all}`;
    if (el && el.dataset.said !== said) {
      el.dataset.said = said;
      el.setAttribute("aria-valuenow", String(whole));
      el.setAttribute("aria-valuetext", `${spokenTime(t)} of ${spokenTime(all)}${chapters?.length ? `, ${spanAt(parts, t)?.title ?? "before the first chapter"}` : ""}`);
    }
  }, [now, parts, chapters]);
  const latestDraw = useRef(draw);
  latestDraw.current = draw;
  const tell = useCallback(() => {
    latestDraw.current();
    const t = now();
    for (const fn of listeners.current) fn(t);
    calls.current.onTimeChange?.(t);
  }, [now]);
  useEffect(draw);
  useEffect(() => {
    if (!playing) return;
    let raf = requestAnimationFrame(function step() {
      tell();
      raf = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(raf);
  }, [playing, tell]);

  const seek = useCallback((t: number) => {
    const el = video.current;
    if (!el) return;
    el.currentTime = within(t, el.duration);
    setEnded(false);
    if (el.currentTime > 0) setBegun(true);
    tell();
  }, [tell]);
  const play = useCallback(() => {
    // The browser may say no, for instance to sound before anyone has touched the page. It then stays paused, with its button.
    void video.current?.play().catch(() => {});
  }, []);
  const pause = useCallback(() => video.current?.pause(), []);
  const stage = useMemo<ClipStage>(() => ({
    now, seek, play, pause, captionsOn,
    length: () => (Number.isFinite(video.current?.duration) ? video.current!.duration : 0),
    playing: () => !!video.current && !video.current.paused,
    listen: (fn) => {
      listeners.current.add(fn);
      return () => listeners.current.delete(fn);
    },
    takeCaptions: () => {
      setTaken((n) => n + 1);
      return () => setTaken((n) => n - 1);
    },
  }), [now, seek, play, pause, captionsOn]);
  useImperativeHandle(ref, () => ({ ...stage, get video() { return video.current; } }), [stage]);

  // A page from a server may have the film ready before this runs, so its state is read once as well as heard.
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    if (el.duration) setLength(el.duration);
    if (el.error) setFailed(true);
    if (startAt > 0) el.currentTime = startAt;
    setPip(document.pictureInPictureEnabled === true && !el.disablePictureInPicture);
  }, [startAt]);
  useEffect(() => {
    if (time !== undefined && video.current && length > 0) {
      video.current.pause();
      video.current.currentTime = within(time, length);
      tell();
    }
  }, [time, length, tell]);
  useEffect(() => {
    const el = video.current;
    if (!el || !autoPlay || reduce || filming || typeof IntersectionObserver === "undefined") return;
    let own = false;
    const watch = new IntersectionObserver(([e]) => {
      if (e!.intersectionRatio >= 0.5 && el.paused && !el.ended && (own || el.currentTime <= startAt + 0.01)) play();
      else if (e!.intersectionRatio < 0.5 && !el.paused) {
        own = true;
        el.pause();
      }
    }, { threshold: [0, 0.5] });
    watch.observe(el);
    return () => watch.disconnect();
  }, [autoPlay, reduce, filming, play, startAt]);

  // Captions: the browser reads the file and says which lines are on. We draw them, so they match the influence.
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const tracks = Array.from(el.textTracks), track = tracks.find((t) => t.language === lang && lang);
    for (const t of tracks) t.mode = t === track ? "hidden" : "disabled";
    const read = () => {
      const next = track?.activeCues ? Array.from(track.activeCues, (c) => plainCue((c as VTTCue).text)).filter(Boolean) : NONE;
      setWords((was) => (was.join("\n") === next.join("\n") ? was : next));
    };
    read();
    track?.addEventListener("cuechange", read);
    // An iPhone plays full screen in its own player, which knows nothing of ours: there the browser draws them.
    const away = () => track && (track.mode = "showing"), back = () => track && (track.mode = "hidden");
    el.addEventListener("webkitbeginfullscreen", away);
    el.addEventListener("webkitendfullscreen", back);
    return () => {
      track?.removeEventListener("cuechange", read);
      el.removeEventListener("webkitbeginfullscreen", away);
      el.removeEventListener("webkitendfullscreen", back);
    };
    // By what the files are, not by the list itself, which a parent may write anew on every render.
  }, [lang, files]);

  useEffect(() => {
    if (!root) return;
    const on = () => setFull(document.fullscreenElement === root);
    document.addEventListener("fullscreenchange", on);
    // Once right away: a page nobody looks at yet doesn't report sizes.
    const measure = () => {
      setWide(root.clientWidth >= 460);
      // The bar, the large button at its smallest, and a little air.
      setLow(root.clientHeight < readNumber(root, "--sui-videoplayer-bar-inset", 0) + readNumber(root, "--sui-videoplayer-button-size", 36) + 28 + 48);
    };
    measure();
    const size = new ResizeObserver(measure);
    size.observe(root);
    return () => {
      document.removeEventListener("fullscreenchange", on);
      size.disconnect();
    };
    // A style has its own sizes, so another style is measured again.
  }, [root, influence]);

  // Controls rest while it plays and nobody reaches for them.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined), noteTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => {
    clearTimeout(timer.current);
    clearTimeout(noteTimer.current);
  }, []);
  const rest = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const at = document.activeElement;
      if (drag.current === null && !(at && root?.contains(at) && at !== root && at.matches(":focus-visible"))) setShown(false);
    }, HIDE);
  }, [root]);
  const wake = useCallback(() => {
    setShown(true);
    rest();
  }, [rest]);
  useEffect(() => {
    if (playing) rest();
  }, [playing, rest]);
  const visible = !filming && (shown || !playing || menu || slow);

  const say = (text: string) => {
    setNote(text);
    clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => setNote(null), 900);
  };
  const toggle = () => (video.current?.paused ? play() : pause());
  const sound = (v: number, quiet = false) => {
    const el = video.current!;
    el.volume = Math.max(0, Math.min(1, v));
    el.muted = quiet;
  };
  const go = (rate: number) => {
    setSpeed(rate);
    if (video.current) video.current.playbackRate = rate;
  };
  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (root?.requestFullscreen) void root.requestFullscreen().catch(() => {});
    else video.current?.webkitEnterFullscreen?.();
  };
  const setLang = (to: string) => {
    setCaptionsOn(to !== "");
    if (to) setLanguage(to);
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const el = video.current, at = e.target as HTMLElement;
    if (!el || filming || failed || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !root?.contains(at)) return;
    if (at.closest("[role=menu], input, textarea, select, [contenteditable=true]")) return;
    const c = clipCommand(e.key);
    // Space presses the button that has focus, so it only plays from elsewhere.
    if (!c || (e.key === " " && at.closest("button, a"))) return;
    e.preventDefault();
    wake();
    if (c.do === "toggle") toggle();
    else if (c.do === "by") {
      seek(now() + c.seconds);
      say(`${c.seconds > 0 ? "Forward" : "Back"} ${Math.abs(c.seconds)} seconds`);
    } else if (c.do === "to") seek(c.share * el.duration);
    else if (c.do === "frame") {
      pause();
      seek(now() + c.by / 24);
    } else if (c.do === "volume") {
      const v = Math.round(Math.max(0, Math.min(1, (muted ? 0 : volume) + c.by)) * 10) / 10;
      sound(v);
      say(`Volume ${Math.round(v * 100)}%`);
    } else if (c.do === "mute") {
      sound(volume || 0.5, !muted);
      say(muted ? "Sound on" : "Muted");
    } else if (c.do === "captions" && (captions.length || taken)) {
      setCaptionsOn(!captionsOn);
      say(captionsOn ? "Captions off" : "Captions on");
    } else if (c.do === "fullscreen") fullscreen();
    else if (c.do === "speed") {
      const next = nextSpeed(speeds, speed, c.by);
      go(next);
      say(`Speed ${next}×`);
    }
  };

  // The timeline is the film's own direction, so it runs left to right in every language.
  const at = (e: PointerEvent) => {
    const r = line.current!.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  };
  const hint = (share: number) => {
    const el = bubble.current, r = line.current!.getBoundingClientRect();
    if (!el) return;
    const t = share * length, name = chapters?.length ? spanAt(parts, t)?.title : undefined;
    (el.firstElementChild as HTMLElement).textContent = name ?? "";
    (el.lastElementChild as HTMLElement).textContent = timecode(t);
    const half = el.offsetWidth / 2 + 2;
    el.style.left = `${Math.max(half - 4, Math.min(r.width - half + 4, share * r.width))}px`;
  };
  const scrub = (e: PointerEvent) => {
    const share = at(e), el = video.current!;
    drag.current = share * el.duration;
    hint(share);
    tell();
    // One jump at a time: asking again before the last one is drawn makes the picture stand still.
    if (!el.seeking) el.currentTime = drag.current;
  };
  const drop = () => {
    if (drag.current === null) return;
    const t = drag.current;
    drag.current = null;
    line.current?.removeAttribute("data-dragging");
    seek(t);
    if (wasPlaying.current) play();
    rest();
  };

  const quiet = muted || volume === 0, name = quiet ? "Unmute" : "Mute", inside = full ? root : container;
  const startLabel = ended ? "Play again" : playing ? "Pause" : "Play";
  const tool = (label: string, icon: ReactNode, press: () => void, more?: Record<string, unknown>) => (
    <Tip content={label} inside={inside}>
      <button type="button" className="sui-videoplayer-button" aria-label={label} onClick={press} {...more}>
        {icon}
      </button>
    </Tip>
  );
  const picture = () => void (document.pictureInPictureElement ? document.exitPictureInPicture() : video.current?.requestPictureInPicture().catch(() => {}));
  // Narrow, picture in picture has its place in the menu, so every button fits.
  const menuName = pip && !wide ? "Speed and more" : captions.length > 1 ? "Speed and captions" : "Speed";
  // A film too low for the large button above the bar shows one of them at a time.
  const large = (!begun || ended || (touch && visible && !low)) && !slow;
  const choices = (value: string, set: (v: string) => void, label: string, list: [string, string][]) => (
    <BaseMenu.RadioGroup value={value} onValueChange={(v) => set(v as string)}>
      <BaseMenu.GroupLabel className="sui-menu-label">{label}</BaseMenu.GroupLabel>
      {list.map(([v, text]) => (
        <BaseMenu.RadioItem key={v} value={v} className="sui-menu-item" closeOnClick>
          <span className="sui-menu-text">{text}</span>
          <BaseMenu.RadioItemIndicator className="sui-menu-check" keepMounted style={{ visibility: v === value ? "visible" : "hidden" }}>
            <CheckIcon />
          </BaseMenu.RadioItemIndicator>
        </BaseMenu.RadioItem>
      ))}
    </BaseMenu.RadioGroup>
  );

  return (
    <div
      ref={setRoot}
      className={cx("sui-videoplayer", className)}
      role="group"
      aria-label={title}
      tabIndex={-1}
      data-expanded={visible ? "" : undefined}
      style={{ aspectRatio, ...style }}
      onKeyDown={key}
      onPointerMove={(e) => e.pointerType === "mouse" && wake()}
      onPointerLeave={(e) => e.pointerType === "mouse" && playing && drag.current === null && setShown(false)}
      onFocus={(e) => (e.target as HTMLElement).matches(":focus-visible") && wake()}
    >
      <video
        ref={video}
        className="sui-videoplayer-film"
        style={{ objectFit: fits ? "cover" : fit }}
        src={typeof src === "string" ? src : undefined}
        poster={poster}
        preload={preload}
        playsInline
        loop={loop}
        muted={muted}
        crossOrigin={crossOrigin}
        aria-label={title}
        tabIndex={-1}
        onPointerDown={(e) => setTouch(e.pointerType !== "mouse")}
        onClick={() => {
          if (filming || failed) return;
          root?.focus({ preventScroll: true });
          // A finger first asks for the controls; a mouse has them already.
          if (touch && begun && controls === "full") return shown && playing ? setShown(false) : wake();
          toggle();
        }}
        onDoubleClick={() => !filming && !touch && controls === "full" && fullscreen()}
        onLoadedMetadata={(e) => {
          const v = e.currentTarget, ratio = v.videoWidth / v.videoHeight;
          setLength(v.duration);
          // A film of the frame's own shape fills it, so no hairline is left where the two round differently.
          setFits(Math.abs(ratio / (v.clientWidth / v.clientHeight) - 1) < 0.01);
          setFailed(false);
          tell();
        }}
        onDurationChange={(e) => setLength(e.currentTarget.duration || 0)}
        onPlay={() => {
          setPlaying(true);
          setBegun(true);
          setEnded(false);
          calls.current.onPlayingChange?.(true);
        }}
        onPause={() => {
          setPlaying(false);
          tell();
          calls.current.onPlayingChange?.(false);
        }}
        onSeeked={(e) => {
          if (drag.current !== null && Math.abs(e.currentTarget.currentTime - drag.current) > 0.05) e.currentTarget.currentTime = drag.current;
          else tell();
          if (e.currentTarget.currentTime > startAt) setBegun(true);
        }}
        onEnded={() => {
          setEnded(true);
          // In a very low film the bar makes room for the large button, so the focus moves to the player.
          if (low && root?.querySelector(".sui-videoplayer-bar")?.contains(document.activeElement)) root.focus({ preventScroll: true });
          calls.current.onEnd?.();
        }}
        onVolumeChange={(e) => {
          setVolume(e.currentTarget.volume);
          setMuted(e.currentTarget.muted);
        }}
        onWaiting={() => setSlow(true)}
        onPlaying={() => setSlow(false)}
        onCanPlay={() => setSlow(false)}
        onError={() => setFailed(true)}
      >
        {typeof src !== "string" && src.map((s, i) => <source key={s.src} src={s.src} type={s.type} onError={i === src.length - 1 ? () => setFailed(true) : undefined} />)}
        {captions.map((c) => (
          <track key={`${c.lang} ${c.src}`} kind="captions" src={c.src} label={c.label} srcLang={c.lang} />
        ))}
      </video>

      {!filming && controls === "full" && <span className="sui-videoplayer-shade" />}
      <ClipContext.Provider value={stage}>
        <div className="sui-videoplayer-over">{children}</div>
        {!taken && words.length > 0 && (
          <div className="sui-videoplayer-captions" lang={lang || undefined} dir="auto">
            {words.map((w, i) => (
              <p key={i} className="sui-videoplayer-caption">
                <span>{w}</span>
              </p>
            ))}
          </div>
        )}
      </ClipContext.Provider>

      <div className="sui-videoplayer-note" role="status" data-open={note ? "" : undefined}>
        {note}
      </div>
      {slow && !failed && <span ref={turn} className="sui-videoplayer-wait" aria-hidden="true" />}

      {failed ? (
        <div className="sui-videoplayer-problem" role="alert">
          <p style={{ margin: 0 }}>This video didn't load.</p>
          <button
            type="button"
            className="sui-videoplayer-again"
            onClick={() => {
              setFailed(false);
              video.current?.load();
            }}
          >
            Try again
          </button>
        </div>
      ) : (
        !filming && controls === "full" && (
          <>
            {large && (
              <div className="sui-videoplayer-place" style={{ "--_low": low ? 1 : 0 } as CSSProperties}>
                <button type="button" className="sui-videoplayer-start" aria-label={`${startLabel}: ${title}`} onClick={() => {
                  // The button goes away, so the focus moves to the player, where every key still works.
                  root?.focus({ preventScroll: true });
                  toggle();
                }}>
                  {ended ? <RetryIcon size={28} /> : playing ? <PauseIcon size={28} /> : <PlayIcon size={28} />}
                </button>
              </div>
            )}
            {!(low && large) && <div className="sui-videoplayer-bar" onPointerEnter={() => clearTimeout(timer.current)} onPointerLeave={rest}>
              {!live && (
                <div
                  ref={line}
                  className="sui-videoplayer-line"
                  dir="ltr"
                  role="slider"
                  tabIndex={0}
                  aria-label="Timeline"
                  aria-valuemin={0}
                  aria-valuemax={Math.floor(length)}
                  aria-valuenow={0}
                  aria-disabled={!length || undefined}
                  onPointerDown={(e) => {
                    if (!length || e.button !== 0) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    e.currentTarget.dataset.dragging = "";
                    wasPlaying.current = playing && !ended;
                    pause();
                    setBegun(true);
                    scrub(e);
                  }}
                  onPointerMove={(e) => {
                    if (drag.current !== null) scrub(e);
                    else if (length && e.pointerType === "mouse") hint(at(e));
                  }}
                  onPointerUp={drop}
                  onPointerCancel={drop}
                >
                  <div ref={bubble} className="sui-videoplayer-bubble" aria-hidden="true">
                    <span />
                    <span />
                  </div>
                  {(parts.length ? parts : [{ from: 0, to: 1 }]).map((s, i, all) => (
                    <span key={i} className="sui-videoplayer-part" style={{ flexGrow: (s.to - s.from) / (all.at(-1)!.to || 1) }}>
                      <span
                        ref={(el) => {
                          fills.current[i] = el;
                        }}
                        className="sui-videoplayer-fill"
                      />
                    </span>
                  ))}
                  <span ref={knob} className="sui-videoplayer-knob" />
                  {onTimeline && length > 0 && <ClipContext.Provider value={stage}>{onTimeline}</ClipContext.Provider>}
                </div>
              )}
              <div className="sui-videoplayer-tools">
                {tool(startLabel, ended ? <RetryIcon size={20} /> : playing ? <PauseIcon size={20} /> : <PlayIcon size={20} />, toggle)}
                <div className="sui-videoplayer-volume">
                  {tool(name, quiet ? <MutedIcon size={20} /> : volume < 0.5 ? <VolumeLowIcon size={20} /> : <VolumeIcon size={20} />, () => sound(volume || 0.5, !quiet))}
                  {wide && !touch && (
                    <div className="sui-videoplayer-level">
                      <Slider aria-label="Volume" min={0} max={1} step={0.05} value={muted ? 0 : volume} onValueChange={(v) => sound(v as number)} getAriaValueText={(_, v) => `${Math.round(v * 100)}%`} />
                    </div>
                  )}
                </div>
                {live ? (
                  <span className="sui-videoplayer-time">Live</span>
                ) : (
                  <span className="sui-videoplayer-time" dir="ltr" style={{ "--_n": timecode(length).length } as CSSProperties}>
                    <span ref={clockText}>0:00</span>
                    <span className="sui-videoplayer-total"> / {timecode(length)}</span>
                  </span>
                )}
                <span style={{ flex: 1 }} />
                {(captions.length > 0 || taken > 0) && tool("Captions", <CaptionsIcon size={20} />, () => setCaptionsOn(!captionsOn), { "aria-pressed": captionsOn, "data-selected": captionsOn ? "" : undefined })}
                <BaseMenu.Root open={menu} onOpenChange={setMenu}>
                  <Tip content={menuName} inside={inside}>
                    <BaseMenu.Trigger className="sui-videoplayer-button" aria-label={menuName === "Speed" ? `Speed, ${speed}×` : menuName}>
                      {speed === 1 ? <SpeedIcon size={20} /> : <span className="sui-videoplayer-rate">{speed}×</span>}
                    </BaseMenu.Trigger>
                  </Tip>
                  <BaseMenu.Portal container={inside}>
                    <BaseMenu.Positioner className="sui-menu-positioner" side="top" align="end" sideOffset={8} collisionPadding={8}>
                      <BaseMenu.Popup className="sui-menu" style={{ minWidth: 140 }}>
                        {choices(String(speed), (v) => go(Number(v)), "Speed", speeds.map((s) => [String(s), s === 1 ? "Normal" : `${s}×`]))}
                        {captions.length > 1 && <BaseMenu.Separator className="sui-menu-separator" />}
                        {captions.length > 1 && choices(lang, setLang, "Captions", [["", "Off"], ...captions.map((c): [string, string] => [c.lang, c.label])])}
                        {pip && !wide && <BaseMenu.Separator className="sui-menu-separator" />}
                        {pip && !wide && (
                          <BaseMenu.Item className="sui-menu-item" onClick={picture}>
                            <span className="sui-menu-text">Picture in picture</span>
                          </BaseMenu.Item>
                        )}
                      </BaseMenu.Popup>
                    </BaseMenu.Positioner>
                  </BaseMenu.Portal>
                </BaseMenu.Root>
                {wide && pip && tool("Picture in picture", <PictureIcon size={20} />, picture)}
                {tool(full ? "Leave full screen" : "Full screen", full ? <FullscreenExitIcon size={20} /> : <FullscreenIcon size={20} />, fullscreen)}
              </div>
            </div>}
          </>
        )
      )}
    </div>
  );
}
