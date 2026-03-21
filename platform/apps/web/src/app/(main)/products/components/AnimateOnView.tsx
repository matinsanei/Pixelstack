"use client";

import React, { useEffect, useRef, useState } from "react";

interface AnimateOnViewProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * AnimateOnView
 * --------------------------------------------------
 * A lightweight visibility-based animation wrapper.
 * Uses the IntersectionObserver API to detect when
 * an element enters the viewport and triggers a
 * one-time animation by toggling CSS classes.
 *
 * Key Features:
 * - Optimized observer configuration for early trigger
 * - Runs only once per element (unobserves after visible)
 * - Minimal overhead and fully client-side
 */
const AnimateOnView: React.FC<AnimateOnViewProps> = ({
  children,
  className = "",
  style = {},
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState<boolean>(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    /**
     * IntersectionObserver configuration
     * - threshold: very low to trigger quickly
     * - rootMargin: triggers slightly before the element
     *   fully enters the viewport for smoother UX
     */
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(element);
        }
      },
      {
        threshold: 0.01,
        rootMargin: "50px",
      }
    );

    observer.observe(element);

    // Cleanup observer on unmount
    return () => {
      if (element) {
        observer.unobserve(element);
      }
    };
  }, []);

  return (
    <div
      ref={ref}
      className={`${className} ${isVisible ? "card-visible" : "card-hidden"}`}
      style={style}
    >
      {children}
    </div>
  );
};

export default AnimateOnView;