"use client";

import { SansaUI } from "../../provider";
// The influence this page was made for. If your project already loads it, you can remove this line.
import "../../styles/influence-shadcn.css";
import "../kit/kit.css";
import "./look.css";
import Page from "./page";

/** Revenue review. A subscription business explains one month of revenue, account by account. */
export default function RevenueReview() {
  return (
    <SansaUI influence="shadcn" platform="web" className="k-page t-revenue-review">
      {/* The page's fonts, from Google Fonts. To serve them yourself, replace this with your own @font-face rules. */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,400..600&family=Libre+Franklin:wght@400..700&display=swap" precedence="default" />
      <Page />
    </SansaUI>
  );
}
