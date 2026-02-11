"use client"; // برای استفاده از هوک‌های کلاینت ساید مثل useRef و useEffect

import React, { useEffect, useRef, useState } from 'react';

// ۱. تعریف پراپ‌ها با استفاده از اینترفیس
interface AnimateOnViewProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

// ۲. تایپ کردن کامپوننت با React.FC
const AnimateOnView: React.FC<AnimateOnViewProps> = ({ children, className = '', style = {} }) => {
  // ۳. تایپ کردن هوک useRef برای اتصال به یک المان div
  const ref = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState<boolean>(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    // Optimized for Firefox: rootMargin for earlier trigger, higher threshold
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(element);
        }
      },
      { 
        threshold: 0.01, // Lower threshold for faster trigger
        rootMargin: '50px' // Trigger 50px before visible
      }
    );

    observer.observe(element);

    // تایپ‌اسکریپت به درستی تشخیص می‌دهد که observer می‌تواند null باشد
    return () => {
      if (element) {
        observer.unobserve(element);
      }
    };
  }, []);

  return (
    <div
      ref={ref}
      className={`${className} ${isVisible ? 'card-visible' : 'card-hidden'}`}
      style={style}
    >
      {children}
    </div>
  );
};

export default AnimateOnView;