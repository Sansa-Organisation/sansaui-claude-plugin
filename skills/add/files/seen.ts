"use client";

import { useEffect, useState } from "react";

/** Whether an element is on screen, for motion that should wait until someone can see it. */
export function useSeen<T extends HTMLElement>() {
  const [el, ref] = useState<T | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setSeen(e!.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, [el]);
  return { ref, seen };
}
