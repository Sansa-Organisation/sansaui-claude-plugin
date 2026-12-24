"use client";

import { SansaUI } from "../../provider";
// The influence this page was made for. If your project already loads it, you can remove this line.
import "../../styles/influence-primer.css";
import "../kit/kit.css";
import "./look.css";
import Page from "./page";

/** API reference. Developer documentation where every example is yours. */
export default function ApiReference() {
  return (
    <SansaUI influence="primer" platform="web" className="k-page t-api-reference">
      {/* The page's fonts, from Google Fonts. To serve them yourself, replace this with your own @font-face rules. */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400..700&family=Spline+Sans+Mono:wght@400..600&display=swap" precedence="default" />
      <Page />
    </SansaUI>
  );
}
