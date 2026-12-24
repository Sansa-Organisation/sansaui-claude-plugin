"use client";

import { Slider as BaseSlider } from "@base-ui/react/slider";
import type { ComponentProps } from "react";
import { cx } from "./lib";
import { thumbName } from "./slider-model";

export interface SliderProps extends Omit<ComponentProps<typeof BaseSlider.Root>, "className" | "children"> {
  className?: string;
  /** Names the thumb for screen readers when there is no visible label. Two thumbs are named from it: "Price" gives "Minimum price" and "Maximum price". */
  "aria-label"?: string;
  /** Names for the thumbs of a range, in order, when minimum and maximum are not the words: ["Opens", "Closes"]. */
  thumbLabels?: string[];
  /** What a screen reader says for a value, such as "Week 6 of 16" instead of "6". Called for each thumb. */
  getAriaValueText?: ComponentProps<typeof BaseSlider.Thumb>["getAriaValueText"];
}

/** A value on a range; pass two values for a range with two thumbs. */
export function Slider({ className, "aria-label": label, thumbLabels, getAriaValueText, ...props }: SliderProps) {
  const value = props.value ?? props.defaultValue;
  const count = Array.isArray(value) ? value.length : 1;
  return (
    <BaseSlider.Root className={cx("sui-slider", className)} aria-label={count > 1 ? label : undefined} {...props}>
      <BaseSlider.Control className="sui-slider-control">
        <BaseSlider.Track className="sui-slider-track">
          <BaseSlider.Indicator className="sui-slider-indicator" />
          {Array.from({ length: count }, (_, i) => (
            <BaseSlider.Thumb key={i} index={count > 1 ? i : undefined} className="sui-slider-thumb" aria-label={thumbName(i, count, label, thumbLabels)} getAriaValueText={getAriaValueText} />
          ))}
        </BaseSlider.Track>
      </BaseSlider.Control>
    </BaseSlider.Root>
  );
}
