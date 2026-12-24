"use client";

import { SiteFooter as Footer, type SiteFooterProps } from "../../sitefooter";

/** The library's footer, held to the page's width. */
export const SiteFooter = (props: SiteFooterProps) => (
  <div className="k-wrap">
    <Footer {...props} />
  </div>
);
