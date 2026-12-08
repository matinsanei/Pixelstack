"use client";

import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

/**
 * Returns `[ref, ready]`. `ready` flips to true once the element is near the
 * viewport (IntersectionObserver with `rootMargin`), or immediately if the
 * browser has no IntersectionObserver.
 *
 * Use it to defer mounting expensive below-the-fold sections: while `ready` is
 * false the section keeps its Suspense fallback (fixed height → no layout
 * shift, no visible change), and its JS chunk doesn't execute on the main
 * thread during initial load — which is the dominant mobile-Lighthouse TBT
 * cost on this site (JS payload is ~1.3–1.5 MB).
 */
export function useDeferredReady<T extends HTMLElement = HTMLDivElement>(
  rootMargin = "900px",
): [RefObject<T | null>, boolean] {
  const ref = useRef<T | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setReady(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setReady(true);
          io.disconnect();
        }
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin]);

  return [ref, ready];
}
