"use client";

import React, { useEffect, useRef } from "react";
import lottie from "lottie-web";

interface LottieBadgeProps {
  animationUrl: string;
  className?: string;
}

const LottieBadge: React.FC<LottieBadgeProps> = ({
  animationUrl,
  className = "",
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<any>(null);

  useEffect(() => {
    if (!containerRef.current || !animationUrl) return;

    animRef.current = lottie.loadAnimation({
      container: containerRef.current,
      renderer: "svg",
      loop: true,
      autoplay: true,
      path: animationUrl,
    });

    return () => {
      animRef.current?.destroy();
      animRef.current = null;
    };
  }, [animationUrl]);

  return (
    <div
      ref={containerRef}
      className={`pointer-events-none ${className}`}
      aria-hidden="true"
    />
  );
};

export default React.memo(LottieBadge);
