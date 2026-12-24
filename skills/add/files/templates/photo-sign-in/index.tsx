"use client";

import { SansaUI } from "../../provider";
// The influence this page was made for. If your project already loads it, you can remove this line.
import "../../styles/influence-cupertino.css";
import "../kit/kit.css";
import "./look.css";
import Page from "./page";

/** Sign in, with art. A sign-in page for a photo archive, with the whole flow behind it. */
export default function PhotoSignIn() {
  return (
    <SansaUI influence="cupertino" platform="web" className="k-page t-photo-sign-in">
      {/* The page's fonts, from Google Fonts. To serve them yourself, replace this with your own @font-face rules. */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hedvig+Letters+Serif:opsz@12..24&display=swap" precedence="default" />
      <Page />
    </SansaUI>
  );
}
