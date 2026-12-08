"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * PageTransition — micro page-enter for bottom-nav route changes.
 * Keyed on pathname: navigating remounts the wrapper (the page's own
 * navigation already remounts it), so a 200ms rise+fade plays. GPU-only,
 * disabled under prefers-reduced-motion.
 */
export default function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAiHub = pathname?.includes('/ai');
  return (
    <div key={isAiHub ? 'ai-hub-shell' : pathname} className="page-enter">
      {children}
    </div>
  );
}
