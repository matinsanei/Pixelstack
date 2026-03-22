"use client";

import { useEffect, RefObject } from "react";

// Unified event type used to handle both mouse and touch interactions
type HandledEvent = MouseEvent | TouchEvent;

export const useClickOutside = (
  // Ref may initially be null until the element mounts
  ref: RefObject<HTMLElement | null>,
  handler: (event: HandledEvent) => void
) => {
  useEffect(() => {
    const listener = (event: HandledEvent) => {
      // Ignore the event if the ref is not assigned
      // or if the click occurred inside the referenced element
      if (!ref.current || ref.current.contains(event.target as Node)) {
        return;
      }

      handler(event);
    };

    document.addEventListener("mousedown", listener);
    document.addEventListener("touchstart", listener);

    return () => {
      document.removeEventListener("mousedown", listener);
      document.removeEventListener("touchstart", listener);
    };
  }, [ref, handler]);
};