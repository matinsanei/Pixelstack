"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Smooth Scroll with pure CSS (no Lenis)
  useEffect(() => {
    document.documentElement.style.scrollBehavior = "smooth";
    return () => {
      document.documentElement.style.scrollBehavior = "";
    };
  }, []);

  // Play fade animation on route change
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    el.classList.add("page-enter");
    const timeout = setTimeout(() => {
      el.classList.remove("page-enter");
    }, 250);

    return () => clearTimeout(timeout);
  }, [pathname]);

  return (
    <div ref={containerRef} className="page-transition-wrapper">
      {children}
    </div>
  );
}
