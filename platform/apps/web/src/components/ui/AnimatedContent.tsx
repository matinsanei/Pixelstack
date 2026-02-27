import React, { useRef, useEffect, ReactNode } from 'react';

interface AnimatedContentProps {
  children: ReactNode;
  distance?: number;
  direction?: 'vertical' | 'horizontal';
  reverse?: boolean;
  duration?: number;
  ease?: string | ((progress: number) => number);
  initialOpacity?: number;
  animateOpacity?: boolean;
  scale?: number;
  threshold?: number;
  delay?: number;
  onComplete?: () => void;
}

const AnimatedContent: React.FC<AnimatedContentProps> = ({
  children,
  distance = 100,
  direction = 'vertical',
  reverse = false,
  duration = 0.8,
  initialOpacity = 0,
  animateOpacity = true,
  scale = 1,
  threshold = 0.1,
  delay = 0,
  onComplete
}) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Create Intersection Observer
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            // Add animation class
            entry.target.classList.add('animate-in');
            
            // Call onComplete after animation duration
            if (onComplete) {
              setTimeout(onComplete, duration * 1000);
            }
            
            // Unobserve after animation
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold }
    );

    // Set initial styles
    const axis = direction === 'horizontal' ? 'X' : 'Y';
    const offset = reverse ? -distance : distance;
    
    el.style.opacity = animateOpacity ? String(initialOpacity) : '1';
    el.style.transform = `translate${axis}(${offset}px) scale(${scale})`;
    el.style.transition = `all ${duration}s cubic-bezier(0.4, 0, 0.2, 1) ${delay}s`;

    // Observe element
    observer.observe(el);

    return () => {
      observer.disconnect();
    };
  }, [
    distance,
    direction,
    reverse,
    duration,
    initialOpacity,
    animateOpacity,
    scale,
    threshold,
    delay,
    onComplete
  ]);

  return <div ref={ref}>{children}</div>;
};

export default AnimatedContent;
