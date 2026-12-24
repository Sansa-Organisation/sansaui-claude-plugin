"use client";

import { type CSSProperties, type ReactNode, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cx } from "./lib";
import { CheckIcon, EyeIcon, EyeOffIcon, WarningIcon } from "./icon-set";
import { type Box, coveredParts, coveredPath, type Edge, type Placement, placements, reachesInto } from "./placement-model";
import { useLocale } from "./provider";

export interface PlacementProblem {
  /** The words, or the name of the picture. */
  text: string;
  /** The edge it lies too close to. */
  edge: Edge;
  /** Where it is, in the placement's own pixels. */
  box: Box;
}

export interface PlacementFrameProps {
  /** One of `placements` by its id, such as "instagram-reels", or your own sizes. */
  placement: string | Placement;
  /** Your design, laid out at the placement's real size: a 1080 by 1920 canvas is 1080 pixels wide in here. */
  children: ReactNode;
  /** Whether the covered parts are shaded. Leave out and the button under the frame decides. */
  showCovered?: boolean;
  /** Swaps left and right, for apps read right to left. */
  mirrored?: boolean;
  /** Warns about words, and anything marked `data-keep` such as a logo, that lie in a covered part. Default true. */
  check?: boolean;
  /** What the check found, each time it changes. Empty when all words are free. */
  onCheck?: (problems: PlacementProblem[]) => void;
  /** The line under the frame with its name, size and what was found. Default true. */
  caption?: boolean;
  /** The tallest the frame may be, in pixels. Default 560. */
  maxHeight?: number;
  className?: string;
  style?: CSSProperties;
}

/** Words and marked pictures that lie under the app's own buttons, in the canvas's pixels. */
function look(canvas: HTMLElement, covered: Box[], place: Placement): PlacementProblem[] {
  const o = canvas.getBoundingClientRect(), k = o.width / place.width, out: PlacementProblem[] = [];
  if (!k || !covered.length) return out;
  const add = (rects: Iterable<DOMRect>, text: string) => {
    let hit: PlacementProblem | null = null;
    for (const r of rects) {
      const b = { x: (r.left - o.left) / k, y: (r.top - o.top) / k, width: r.width / k, height: r.height / k }, edge = reachesInto(b, covered, place.width, place.height);
      if (!edge) continue;
      if (!hit) hit = { text, edge, box: b };
      else {
        // Several covered lines of one text are one finding, with one frame around them.
        const a = hit.box, x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
        hit.box = { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y };
      }
    }
    if (hit) out.push(hit);
  };
  const walk = document.createTreeWalker(canvas, NodeFilter.SHOW_TEXT), range = document.createRange();
  while (walk.nextNode()) {
    const node = walk.currentNode, text = node.textContent!.trim(), el = node.parentElement!;
    if (!text || el.closest("[aria-hidden=true], [data-keep], script, style") || !el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) continue;
    range.selectNodeContents(node);
    add(range.getClientRects(), text);
  }
  for (const el of canvas.querySelectorAll<HTMLElement>("[data-keep]")) add([el.getBoundingClientRect()], el.dataset.keep || el.getAttribute("alt") || el.getAttribute("aria-label") || el.textContent?.trim() || "A marked part");
  return out.sort((a, b) => a.box.y - b.box.y);
}

const short = (s: string) => (s.length > 32 ? `${s.slice(0, 30).trimEnd()}…` : s);

/**
 * Your design at the exact size of an ad or a vertical video, scaled down to fit. It shades what the app will cover with
 * its own buttons, and says which of your words end up under them.
 */
export function PlacementFrame({ placement, children, showCovered, mirrored = false, check = true, onCheck, caption = true, maxHeight = 560, className, style }: PlacementFrameProps) {
  const place = typeof placement === "string" ? placements.find((p) => p.id === placement) : placement, locale = useLocale(), id = useId();
  if (!place) throw new Error(`There is no placement called "${String(placement)}". Known: ${placements.map((p) => p.id).join(", ")}.`);
  const { width, height } = place, stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLDivElement>(null), [scale, setScale] = useState(0), [on, setOn] = useState(true), [problems, setProblems] = useState<PlacementProblem[]>([]);
  const shown = showCovered ?? on, covered = useMemo(() => coveredParts(place, mirrored), [place, mirrored]), tell = useRef(onCheck);
  tell.current = onCheck;

  useLayoutEffect(() => {
    const el = stage.current!, read = () => setScale(el.clientWidth / width);
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, [width]);

  // Looks again when the design changes, a font arrives or a picture loads, at most once a frame.
  useEffect(() => {
    const el = canvas.current;
    if (!el || !check || !scale) return;
    let raf = 0, last = "";
    const run = () => {
      raf = 0;
      const found = look(el, covered, place), now = JSON.stringify(found);
      if (now === last) return;
      last = now;
      setProblems(found);
      tell.current?.(found);
    };
    const soon = () => {
      raf ||= requestAnimationFrame(run);
    };
    soon();
    const change = new MutationObserver(soon), size = new ResizeObserver(soon);
    change.observe(el, { subtree: true, childList: true, characterData: true, attributes: true });
    size.observe(el);
    void document.fonts?.ready.then(soon);
    el.addEventListener("load", soon, true);
    return () => {
      cancelAnimationFrame(raf);
      change.disconnect();
      size.disconnect();
      el.removeEventListener("load", soon, true);
    };
  }, [check, covered, place, scale]);

  const found = check ? problems : [], has = covered.length > 0;
  return (
    <figure className={cx("sui-placement", className)} style={{ maxWidth: Math.round((maxHeight * width) / height), ...style }}>
      <div ref={stage} className="sui-placement-stage" dir="ltr" style={{ aspectRatio: `${width} / ${height}` }}>
        <div ref={canvas} className="sui-placement-canvas" style={{ width, height, transform: `scale(${scale})`, visibility: scale ? undefined : "hidden" }}>
          {children}
        </div>
        {has && shown && (
          <svg className="sui-placement-covered" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
            <defs>
              <pattern id={id} width={width / 45} height={width / 45} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <path d={`M0 0V${width / 45}`} className="sui-placement-hatch" strokeWidth={width / 200} />
              </pattern>
            </defs>
            <path d={coveredPath(covered)} className="sui-placement-shade" />
            <path d={coveredPath(covered)} fill={`url(#${id})`} />
            {found.map((p, i) => (
              <rect key={i} x={p.box.x - width / 120} y={p.box.y - width / 160} width={p.box.width + width / 60} height={p.box.height + width / 80} rx={width / 120} className="sui-placement-mark" vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
        )}
      </div>
      {caption && (
        <figcaption className="sui-placement-caption">
          <div className="sui-placement-row">
            <span className="sui-placement-name">
              <strong>{place.name}</strong>
              <span className="sui-placement-size">
                <bdi>
                  {width} × {height}
                </bdi>
                {place.checked && (
                  <>
                    {" · "}
                    {place.source ? (
                      <a href={place.source} target="_blank" rel="noreferrer">
                        checked {new Date(`${place.checked}T12:00:00Z`).toLocaleDateString(locale, { month: "short", year: "numeric", timeZone: "UTC" })}
                      </a>
                    ) : (
                      `checked ${place.checked}`
                    )}
                  </>
                )}
              </span>
            </span>
            {has && showCovered === undefined && (
              <button type="button" className="sui-placement-toggle" aria-pressed={on} aria-label="Show what the app covers" onClick={() => setOn(!on)}>
                {on ? <EyeIcon size={18} /> : <EyeOffIcon size={18} />}
              </button>
            )}
          </div>
          {check && has && (
            <div role="status" className="sui-placement-result" data-invalid={found.length ? "" : undefined}>
              {found.length ? <WarningIcon /> : <CheckIcon />}
              {found.length ? (
                <ul className="sui-placement-list">
                  {found.slice(0, 4).map((p, i) => (
                    <li key={i}>
                      “<bdi>{short(p.text)}</bdi>” is covered at the {p.edge}
                    </li>
                  ))}
                  {found.length > 4 && <li>and {found.length - 4} more</li>}
                </ul>
              ) : (
                <span>All words are clear of the app's own buttons</span>
              )}
            </div>
          )}
          {place.note && <span className="sui-placement-note">{place.note}</span>}
        </figcaption>
      )}
    </figure>
  );
}
