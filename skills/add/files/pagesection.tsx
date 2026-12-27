"use client";

import { type CSSProperties, type ReactNode, useId } from "react";
import { cx } from "./lib";

export interface PageSectionProps {
  /** The section's heading. In the first screen it is the page's h1. */
  title?: ReactNode;
  /** One or two lines under the title. */
  lead?: ReactNode;
  /** One primary button and at most one quieter one. */
  actions?: ReactNode;
  /** A small line under the buttons, such as the price. */
  note?: ReactNode;
  /** Makes this the first screen of the page: a larger title, and an h1. */
  opening?: boolean;
  /** "plain" has the page's own color, "soft" a tint of the accent, "band" the palette's deep color with light text, and "accent" the accent itself with light text. Default "plain". */
  tone?: "plain" | "soft" | "band" | "accent";
  /** A picture, a chart or a working piece of the product. */
  media?: ReactNode;
  /** Whether the media stands under the text or next to it. Default "beside" with media, else "below". */
  layout?: "beside" | "below";
  /** Which side the media stands on when it is beside the text. The text is still read first. Default "end". */
  mediaSide?: "start" | "end";
  /** A picture that reaches both edges of the window, at the foot of the section. On a wide first screen it rises beside the text. */
  scene?: ReactNode;
  /** The rest of the section, such as PageFeatures. */
  children?: ReactNode;
  /** The width of your page's content without the space at its sides. Default 1200, as in SiteHeader and SiteFooter. */
  maxWidth?: number | string;
  /** The space at the sides of your page, when it isn't the default 16px on a phone and 24px on a wide screen. */
  gutter?: number | string;
  /** The level of the title. Default 1 in the first screen, else 2. */
  headingLevel?: 1 | 2 | 3;
  /** Where links to this section point: "prices" for "#prices". */
  id?: string;
  className?: string;
}

const size = (v?: number | string) => (typeof v === "number" ? `${v}px` : v);

/**
 * A full-width section of a website: the first screen, a band in the palette's color, or any part in between. Its sides line
 * up with SiteHeader and SiteFooter, and text in it has website size. It needs no script, so it can stay a server component.
 */
export function PageSection({ title, lead, actions, note, opening = false, tone = "plain", media, layout, mediaSide = "end", scene, children, maxWidth, gutter, headingLevel, id, className }: PageSectionProps) {
  const heading = useId();
  const H = `h${headingLevel ?? (opening ? 1 : 2)}` as const;
  const beside = media != null && layout !== "below";
  return (
    <section
      id={id}
      className={cx("sui-pagesection", className)}
      aria-labelledby={title != null ? heading : undefined}
      data-opening={opening ? "" : undefined}
      data-tone={tone === "plain" ? undefined : tone}
      data-layout={beside ? "beside" : undefined}
      data-media={beside && mediaSide === "start" ? "start" : undefined}
      style={{ "--sui-pagesection-max-width": size(maxWidth), "--_gutter": size(gutter) } as CSSProperties}
    >
      <div className="sui-pagesection-inner">
        {(title != null || lead != null || actions != null || note != null) && (
          <div className="sui-pagesection-head">
            {title != null && (
              <H id={heading} className="sui-pagesection-title">
                {title}
              </H>
            )}
            {lead != null && <p className="sui-pagesection-lead">{lead}</p>}
            {actions != null && <div className="sui-pagesection-actions">{actions}</div>}
            {note != null && <p className="sui-pagesection-note">{note}</p>}
          </div>
        )}
        {media != null && <div className="sui-pagesection-media">{media}</div>}
        {children}
      </div>
      {scene != null && <div className="sui-pagesection-scene">{scene}</div>}
    </section>
  );
}

export interface PageFeaturesProps {
  /** PageFeature elements. Two in a row are never the same width. */
  children: ReactNode;
  className?: string;
}

/** Features that aren't a row of matching cards: a wide one, two narrow ones, a wide one. */
export function PageFeatures({ children, className }: PageFeaturesProps) {
  return <div className={cx("sui-pagesection-features", className)}>{children}</div>;
}

export interface PageFeatureProps {
  title: ReactNode;
  /** One or two sentences. */
  children?: ReactNode;
  /** What shows it: a drawing, a number, a small working part. Beside the text in a wide feature, under it in a narrow one. */
  media?: ReactNode;
  /** "soft" has a tint of the accent, "band" the palette's deep color. Use each once at most. Default "plain". */
  tone?: "plain" | "soft" | "band";
  /** The level of the title. Default 3. */
  headingLevel?: 2 | 3 | 4;
  className?: string;
}

/** One of the features in PageFeatures. */
export function PageFeature({ title, children, media, tone = "plain", headingLevel = 3, className }: PageFeatureProps) {
  const H = `h${headingLevel}` as const;
  return (
    <div className={cx("sui-pagesection-feature", className)} data-tone={tone === "plain" ? undefined : tone}>
      <div className="sui-pagesection-feature-text">
        <H className="sui-pagesection-feature-title">{title}</H>
        {children != null && <div>{children}</div>}
      </div>
      {media != null && <div className="sui-pagesection-feature-media">{media}</div>}
    </div>
  );
}
