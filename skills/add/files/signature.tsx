"use client";

import { type PointerEvent, type ReactNode, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { cx } from "./lib";
import { Button } from "./button";
import { TextField } from "./field";

type Point = { x: number; y: number; w: number };
type Stroke = Point[];

export interface SignaturePadProps {
  /** Default "Signature". */
  label?: ReactNode;
  /** A PNG data URL of the signature on a transparent background, or null when it is empty. */
  onChange?: (png: string | null, how: "drawn" | "typed") => void;
  /** A starting name for typing instead of drawing. */
  typedName?: string;
  /** Ink of the exported PNG. Default near-black, whatever the theme, so the signature prints. */
  exportColor?: string;
  disabled?: boolean;
  className?: string;
}

/** Draws strokes with quadratic curves through the midpoints of the samples, so they read smooth, not polygonal. */
function paint(ctx: CanvasRenderingContext2D, strokes: Stroke[], color: string, scale: number) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const s of strokes) {
    if (s.length === 1) {
      const p = s[0]!;
      ctx.beginPath();
      ctx.arc(p.x * scale, p.y * scale, (p.w * scale) / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1]!;
      const b = s[i]!;
      const prevMid = i === 1 ? a : { x: (s[i - 2]!.x + a.x) / 2, y: (s[i - 2]!.y + a.y) / 2 };
      const mid = i === s.length - 1 ? b : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      ctx.beginPath();
      ctx.lineWidth = ((a.w + b.w) / 2) * scale;
      ctx.moveTo(prevMid.x * scale, prevMid.y * scale);
      ctx.quadraticCurveTo(a.x * scale, a.y * scale, mid.x * scale, mid.y * scale);
      ctx.stroke();
    }
  }
}

/** Reads a parameter of this component from CSS, so the ink follows the influence and the theme. */
const cssVar = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(name).trim();

/**
 * A signature pad: draw with a mouse, pen or finger, or type your name instead. Undo removes the last stroke, Clear
 * starts over, and onChange gets a PNG data URL each time the signature changes.
 */
export function SignaturePad({ label = "Signature", onChange, typedName = "", exportColor = "#111111", disabled = false, className }: SignaturePadProps) {
  const id = useId();
  const pad = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const drawing = useRef<Stroke | null>(null);
  const [count, setCount] = useState(0);
  const [mode, setMode] = useState<"draw" | "type">("draw");
  const [name, setName] = useState(typedName);
  const [announce, setAnnounce] = useState("");
  const typeId = `${id}-typed`;
  const typeInput = { get current() { return document.getElementById(typeId) as HTMLInputElement | null; } };
  const modeButton = useRef<HTMLButtonElement>(null);

  const redraw = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    paint(ctx, drawing.current ? [...strokes.current, drawing.current] : strokes.current, cssVar(c, "--sui-signature-ink") || "currentColor", dpr);
  }, []);

  // The canvas backing store follows its box and the pixel ratio; strokes are kept in CSS pixels and repainted.
  useLayoutEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const fit = () => {
      const dpr = window.devicePixelRatio || 1;
      c.width = Math.round(c.clientWidth * dpr);
      c.height = Math.round(c.clientHeight * dpr);
      redraw();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(c);
    // The ink is a theme color: repaint when the theme or influence changes on the document.
    const mo = new MutationObserver(redraw);
    mo.observe(document.documentElement, { attributes: true, subtree: false });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [redraw, mode]);

  const exportDrawn = (): string | null => {
    const c = canvas.current;
    if (!c || !strokes.current.length) return null;
    const out = document.createElement("canvas");
    const scale = 2;
    out.width = c.clientWidth * scale;
    out.height = c.clientHeight * scale;
    paint(out.getContext("2d")!, strokes.current, exportColor, scale);
    return out.toDataURL("image/png");
  };

  const exportTyped = (text: string): string | null => {
    const c = canvas.current ?? pad.current;
    if (!text.trim() || !pad.current) return null;
    const scale = 2;
    const size = parseFloat(cssVar(pad.current, "--sui-signature-typed-size")) || 32;
    const family = cssVar(pad.current, "--sui-signature-typed-family") || "cursive";
    const out = document.createElement("canvas");
    const probe = out.getContext("2d")!;
    probe.font = `${size * scale}px ${family}`;
    const width = Math.ceil(probe.measureText(text).width) + 16 * scale;
    out.width = Math.max(width, (c?.clientWidth ?? 300) * scale);
    out.height = Math.round(size * 1.6 * scale);
    const ctx = out.getContext("2d")!;
    ctx.font = `${size * scale}px ${family}`;
    ctx.fillStyle = exportColor;
    ctx.textBaseline = "middle";
    ctx.fillText(text, 8 * scale, out.height / 2);
    return out.toDataURL("image/png");
  };

  const commit = (message: string) => {
    setCount(strokes.current.length);
    setAnnounce(message);
    onChange?.(exportDrawn(), "drawn");
  };

  const point = (e: PointerEvent<HTMLCanvasElement>): Point => {
    const box = e.currentTarget.getBoundingClientRect();
    const base = parseFloat(cssVar(e.currentTarget, "--sui-signature-ink-width")) || 2.5;
    // A pen reports pressure; a mouse reports 0.5 while pressed. Map 0.5 to the base width.
    const pressure = e.pointerType === "pen" && e.pressure > 0 ? e.pressure : 0.5;
    return { x: e.clientX - box.left, y: e.clientY - box.top, w: base * (0.6 + pressure * 0.8) };
  };

  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    if (disabled || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = [point(e)];
    redraw();
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const s = drawing.current;
    if (!s) return;
    // Coalesced events keep fast strokes smooth on high-rate pointers.
    const coalesced = e.nativeEvent.getCoalescedEvents?.();
    const events = coalesced?.length ? coalesced : [e.nativeEvent];
    const box = e.currentTarget.getBoundingClientRect();
    const w = point(e).w;
    for (const ev of events) {
      const p = { x: ev.clientX - box.left, y: ev.clientY - box.top, w };
      const last = s[s.length - 1]!;
      if (Math.hypot(p.x - last.x, p.y - last.y) >= 1.5) s.push(p);
    }
    redraw();
  };
  const up = () => {
    const s = drawing.current;
    if (!s) return;
    drawing.current = null;
    strokes.current = [...strokes.current, s];
    redraw();
    commit(`Stroke ${strokes.current.length} drawn.`);
  };

  const undo = () => {
    strokes.current = strokes.current.slice(0, -1);
    redraw();
    commit(strokes.current.length ? `Last stroke removed. ${strokes.current.length} left.` : "Last stroke removed. The pad is empty.");
    // Undo turns off with the last stroke; keep focus on a control that stays.
    if (!strokes.current.length) modeButton.current?.focus();
  };
  const clear = () => {
    if (mode === "type") {
      setName("");
      setAnnounce("Name cleared.");
      onChange?.(null, "typed");
      typeInput.current?.focus();
      return;
    }
    strokes.current = [];
    redraw();
    commit("Signature cleared.");
    modeButton.current?.focus();
  };

  const switchMode = () => {
    const next = mode === "draw" ? "type" : "draw";
    setMode(next);
    setAnnounce(next === "type" ? "Type your name in the field below the pad." : "Draw your signature on the pad.");
    if (next === "type") {
      onChange?.(exportTyped(name), "typed");
      requestAnimationFrame(() => typeInput.current?.focus());
    } else onChange?.(exportDrawn(), "drawn");
  };

  useEffect(() => {
    if (mode === "type") onChange?.(exportTyped(name), "typed");
    // Only the typed name drives this; onChange identity changes should not re-export.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  const empty = mode === "draw" ? count === 0 : !name.trim();
  const labelId = `${id}-label`;
  return (
    <div className={cx("sui-signature", className)} role="group" aria-labelledby={labelId}>
      <div className="sui-signature-label" id={labelId}>
        {label}
      </div>
      <div className="sui-signature-pad" ref={pad} data-disabled={disabled ? "" : undefined}>
        <div className="sui-signature-line" />
        {mode === "draw" ? (
          <>
            <canvas
              ref={canvas}
              className="sui-signature-canvas"
              role="img"
              aria-label={count ? `Signature pad, ${count} ${count === 1 ? "stroke" : "strokes"} drawn` : "Signature pad, empty. Draw with a mouse, pen or finger, or type your name instead."}
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
            />
            {count === 0 && (
              <div className="sui-signature-placeholder" aria-hidden="true">
                Sign above the line
              </div>
            )}
          </>
        ) : (
          <div className="sui-signature-typed" aria-hidden="true">
            {name}
          </div>
        )}
      </div>
      {mode === "type" && <TextField id={typeId} label="Your full name" value={name} onChange={(e) => setName(e.currentTarget.value)} disabled={disabled} autoComplete="name" />}
      <div className="sui-signature-toolbar">
        {mode === "draw" && (
          <Button variant="secondary" size="sm" onClick={undo} disabled={disabled || count === 0}>
            Undo
          </Button>
        )}
        <Button variant="secondary" size="sm" onClick={clear} disabled={disabled || empty}>
          Clear
        </Button>
        <Button ref={modeButton} variant="ghost" size="sm" onClick={switchMode} disabled={disabled}>
          {mode === "draw" ? "Type your name instead" : "Draw instead"}
        </Button>
      </div>
      <div className="sui-signature-status" role="status">
        {announce}
      </div>
    </div>
  );
}
