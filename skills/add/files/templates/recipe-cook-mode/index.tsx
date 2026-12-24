"use client";

import { SansaUI } from "../../provider";
// The influence this page was made for. If your project already loads it, you can remove this line.
import "../../styles/influence-shadcn.css";
import "../kit/kit.css";
import "./look.css";
import Page from "./page";

/** Recipe with cook mode. A recipe you can cook from with floury hands. */
export default function RecipeCookMode() {
  return (
    <SansaUI influence="shadcn" platform="web" className="k-page t-recipe-cook-mode">
      {/* The page's fonts, from Google Fonts. To serve them yourself, replace this with your own @font-face rules. */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Literata:opsz,wght@7..72,400..600&family=Figtree:wght@400..700&display=swap" precedence="default" />
      <Page />
    </SansaUI>
  );
}
