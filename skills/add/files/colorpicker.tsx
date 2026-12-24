"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Slider as BaseSlider } from "@base-ui/react/slider";
import { type CSSProperties, type FocusEvent, type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { cx } from "./lib";
import { useDir } from "./provider";
import { formatOklch, type Hsv, hsvToRgb, parseHex, type Rgba, rgbToHsv, rgbToOklch, toHex } from "./color";
import { TextField } from "./field";

export interface ColorPickerColor extends Rgba {
  /** The color as a CSS oklch() string, ready for a palette. */
  oklch: string;
}

export interface ColorPickerSwatch {
  value: string;
  /** Names the swatch for screen readers, e.g. "Ocean". Default: its hex value. */
  label?: string;
}

export interface ColorPickerProps {
  /** "#rrggbb" or "#rrggbbaa". */
  value?: string;
  defaultValue?: string;
  onValueChange?: (hex: string, color: ColorPickerColor) => void;
  /** Shows the alpha strip. Default true. */
  alpha?: boolean;
  swatches?: (string | ColorPickerSwatch)[];
  /** What the color is for, e.g. "Label color". */
  "aria-label"?: string;
  disabled?: boolean;
  className?: string;
}

// The strips are Base UI sliders, which run right to left in right-to-left pages, so their gradients turn with them.
const hues = (to: string) => `linear-gradient(to ${to}, #f00 0%, #ff0 16.67%, #0f0 33.33%, #0ff 50%, #00f 66.67%, #f0f 83.33%, #f00 100%)`;
const CHECKER = "conic-gradient(var(--sui-colorpicker-checker-b) 25%, var(--sui-colorpicker-checker-a) 0 50%, var(--sui-colorpicker-checker-b) 0 75%, var(--sui-colorpicker-checker-a) 0) 0 0 / 8px 8px";
const pct = (n: number) => `${Math.round(n * 100)}%`;
const css = ({ r, g, b, alpha }: Rgba) => `rgb(${r} ${g} ${b} / ${alpha})`;

interface State extends Hsv {
  alpha: number;
}

const fromHex = (hex: string | undefined, keepHue = 0): State => {
  const rgb = (hex && parseHex(hex)) || { r: 0, g: 0, b: 0, alpha: 1 };
  const hsv = rgbToHsv(rgb);
  // Grays and black have no hue; keep the one the strip shows.
  return { ...hsv, h: hsv.s === 0 || hsv.v === 0 ? keepHue : hsv.h, alpha: rgb.alpha };
};

function useFocusVisible() {
  const [on, setOn] = useState(false);
  return {
    on,
    props: {
      onFocus: (e: FocusEvent<HTMLElement>) => setOn((e.target as HTMLElement).matches(":focus-visible")),
      onBlur: () => setOn(false),
    },
  };
}

/**
 * Picks a color by a saturation and brightness area, hue and alpha strips, a hex field and swatches. The area's thumb
 * is a 2D slider: Left and Right change saturation, Up and Down brightness, Shift moves by 10.
 */
export function ColorPicker({ value, defaultValue = "#3b82f6", onValueChange, alpha: showAlpha = true, swatches, "aria-label": label = "Color", disabled, className }: ColorPickerProps) {
  const [state, setState] = useState<State>(() => fromHex(value ?? defaultValue));
  const [draft, setDraft] = useState<string | null>(null);
  const to = useDir() === "rtl" ? "left" : "right";
  const [dragging, setDragging] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLDivElement>(null);
  const hueFocus = useFocusVisible();
  const alphaFocus = useFocusVisible();

  const rgba: Rgba = { ...hsvToRgb(state), alpha: showAlpha ? state.alpha : 1 };
  const hex = toHex(rgba);

  // Follow a controlled value, unless it is the color already shown (which keeps the hue of grays).
  useEffect(() => {
    if (value !== undefined && parseHex(value) && toHex(parseHex(value)!) !== hex) setState((s) => fromHex(value, s.h));
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  const commit = (next: State) => {
    setState(next);
    const out: Rgba = { ...hsvToRgb(next), alpha: showAlpha ? next.alpha : 1 };
    onValueChange?.(toHex(out), { ...out, oklch: formatOklch(rgbToOklch(out)) });
  };

  const fromPointer = (e: PointerEvent<HTMLDivElement>) => {
    const r = area.current!.getBoundingClientRect();
    commit({ ...state, s: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), v: Math.min(1, Math.max(0, 1 - (e.clientY - r.top) / r.height)) });
  };

  const onAreaKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const d = e.shiftKey ? 0.1 : 0.01;
    const moves: Record<string, Partial<State>> = {
      ArrowLeft: { s: state.s - d },
      ArrowRight: { s: state.s + d },
      ArrowUp: { v: state.v + d },
      ArrowDown: { v: state.v - d },
      PageUp: { v: state.v + 0.1 },
      PageDown: { v: state.v - 0.1 },
      Home: { s: 0 },
      End: { s: 1 },
    };
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    const next = { ...state, ...m };
    commit({ ...next, s: Math.min(1, Math.max(0, Math.round(next.s * 100) / 100)), v: Math.min(1, Math.max(0, Math.round(next.v * 100) / 100)) });
  };

  const applyDraft = () => {
    if (draft === null) return;
    const parsed = parseHex(draft);
    if (parsed) commit(fromHex(toHex(parsed), state.h));
    setDraft(null);
  };
  const draftInvalid = draft !== null && draft.trim() !== "" && !parseHex(draft);

  const list = (swatches ?? []).map((s) => (typeof s === "string" ? { value: s } : s));
  const chosen = list.find((s) => parseHex(s.value) && toHex(parseHex(s.value)!) === hex)?.value ?? "";
  const solid = css({ ...rgba, alpha: 1 });

  return (
    <div className={cx("sui-colorpicker", className)} role="group" aria-label={label} data-disabled={disabled ? "" : undefined}>
      <div
        ref={area}
        className="sui-colorpicker-area"
        style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), hsl(${state.h} 100% 50%)` }}
        onPointerDown={(e) => {
          if (disabled || e.button !== 0) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          thumb.current?.focus({ preventScroll: true });
          setDragging(true);
          fromPointer(e);
        }}
        onPointerMove={(e) => dragging && fromPointer(e)}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
      >
        <div
          ref={thumb}
          className="sui-colorpicker-area-thumb"
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-roledescription="2D slider"
          aria-label="Saturation and brightness"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(state.s * 100)}
          aria-valuetext={`Saturation ${pct(state.s)}, brightness ${pct(state.v)}`}
          aria-disabled={disabled || undefined}
          data-dragging={dragging ? "" : undefined}
          style={{ left: pct(state.s), top: pct(1 - state.v), backgroundColor: solid }}
          onKeyDown={onAreaKey}
        />
      </div>

      <div className="sui-colorpicker-row">
        <div className="sui-colorpicker-channels">
          <BaseSlider.Root className="sui-colorpicker-channel" min={0} max={359} value={Math.round(state.h)} disabled={disabled} onValueChange={(h) => commit({ ...state, h: h as number })}>
            <BaseSlider.Control>
              <BaseSlider.Track className="sui-colorpicker-channel-track" style={{ background: hues(to) }}>
                <BaseSlider.Thumb
                  className="sui-colorpicker-channel-thumb"
                  aria-label="Hue"
                  getAriaValueText={(_, h) => `${h} degrees`}
                  style={{ backgroundColor: `hsl(${state.h} 100% 50%)` }}
                  data-highlighted={hueFocus.on ? "" : undefined}
                  {...hueFocus.props}
                />
              </BaseSlider.Track>
            </BaseSlider.Control>
          </BaseSlider.Root>
          {showAlpha && (
            <BaseSlider.Root
              className="sui-colorpicker-channel"
              min={0}
              max={100}
              value={Math.round(state.alpha * 100)}
              disabled={disabled}
              onValueChange={(a) => commit({ ...state, alpha: (a as number) / 100 })}
            >
              <BaseSlider.Control>
                <BaseSlider.Track className="sui-colorpicker-channel-track" style={{ background: `linear-gradient(to ${to}, transparent, ${solid}), ${CHECKER}` }}>
                  <BaseSlider.Thumb
                    className="sui-colorpicker-channel-thumb"
                    aria-label="Opacity"
                    getAriaValueText={(_, a) => `${a}%`}
                    style={{ background: `linear-gradient(${css(rgba)}, ${css(rgba)}), ${CHECKER}` }}
                    data-highlighted={alphaFocus.on ? "" : undefined}
                    {...alphaFocus.props}
                  />
                </BaseSlider.Track>
              </BaseSlider.Control>
            </BaseSlider.Root>
          )}
        </div>
        <span className="sui-colorpicker-preview" aria-hidden="true">
          <span style={{ display: "block", width: "100%", height: "100%", backgroundColor: css(rgba) }} />
        </span>
      </div>

      <TextField
        label="Hex"
        size="sm"
        value={draft ?? hex}
        invalid={draftInvalid}
        error={draftInvalid ? "Use 3, 6 or 8 hex digits" : undefined}
        disabled={disabled}
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => setDraft(e.currentTarget.value)}
        onBlur={applyDraft}
        onKeyDown={(e) => {
          if (e.key === "Enter") applyDraft();
          if (e.key === "Escape") setDraft(null);
        }}
      />

      {list.length > 0 && (
        <RadioGroup
          className="sui-colorpicker-swatches"
          aria-label="Swatches"
          value={chosen}
          disabled={disabled}
          onValueChange={(v) => {
            const p = parseHex(v as string);
            if (p) commit(fromHex(toHex(p), state.h));
          }}
        >
          {list.map((s) => (
            <Radio.Root
              key={s.value}
              value={s.value}
              className="sui-colorpicker-swatch"
              aria-label={s.label ?? s.value}
              style={{ backgroundColor: s.value } as CSSProperties}
            />
          ))}
        </RadioGroup>
      )}
    </div>
  );
}
