"use client";

import React, { useEffect, useRef } from 'react';

interface LoadMoreTriggerProps {
  onLoadMore: () => void;
  hasMore: boolean;
  isLoading: boolean;
}

const LoadMoreTrigger: React.FC<LoadMoreTriggerProps> = ({ onLoadMore, hasMore, isLoading }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || !hasMore) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !isLoading) {
          onLoadMore();
          // Detach after one fire; effect will re-attach when loading completes
          observer.unobserve(element);
        }
      },
      {
        root: null,
        rootMargin: '0px 0px 400px 0px', // trigger a bit earlier to smooth loading
        threshold: 0.1,
      }
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [hasMore, isLoading, onLoadMore]);

  return <div ref={ref} aria-hidden="true" className="w-full h-1" />;
};

export default LoadMoreTrigger;