"use client";

import { SansaUI } from "../../provider";
// The influence this page was made for. If your project already loads it, you can remove this line.
import "../../styles/influence-cupertino.css";
import "../kit/kit.css";
import "./look.css";
import Page from "./page";

/** Household budget. A family's month in envelopes, not in a spreadsheet. */
export default function HouseholdBudget() {
  return (
    <SansaUI influence="cupertino" platform="web" className="k-page t-household-budget">
      {/* The page's fonts, from Google Fonts. To serve them yourself, replace this with your own @font-face rules. */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400..700&family=Kalam:wght@400;700&display=swap" precedence="default" />
      <Page />
    </SansaUI>
  );
}
