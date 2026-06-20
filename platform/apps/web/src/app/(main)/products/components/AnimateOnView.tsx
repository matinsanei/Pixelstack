"use client";

import React, { useEffect, useRef, useState } from "react";

interface AnimateOnViewProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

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

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          // will-change فقط لحظه قبل از انیمیشن — نه از ابتدا روی همه کارت‌ها
          element.style.willChange = "opacity, transform";
          setIsVisible(true);
          observer.unobserve(element);

          // بعد از اتمام انیمیشن will-change را پاک می‌کنیم
          element.addEventListener(
            "transitionend",
            () => { element.style.willChange = "auto"; },
            { once: true }
          );
        }
      },
      { threshold: 0.01, rootMargin: "50px" }
    );

    observer.observe(element);
    return () => observer.unobserve(element);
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
