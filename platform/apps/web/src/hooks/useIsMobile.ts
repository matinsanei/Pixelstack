"use client";

import { useState, useEffect } from "react";

/**
 * useIsMobile
 *
 * React hook for detecting viewport changes using the MediaQuery API.
 * Designed for responsive behavior inside client-side components.
 *
 * Default breakpoint matches typical tablet/mobile ranges (≤1023px).
 * The hook safely initializes on the client and listens for viewport updates.
 */

const useIsMobile = (query: string = "(max-width: 1023px)") => {
  const [isMatching, setIsMatching] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia(query);

    // Initialize state with the current match status on client mount
    setIsMatching(mediaQuery.matches);

    const handler = (event: MediaQueryListEvent) => {
      setIsMatching(event.matches);
    };

    mediaQuery.addEventListener("change", handler);

    return () => {
      mediaQuery.removeEventListener("change", handler);
    };
  }, [query]);

  return isMatching;
};

export default useIsMobile;