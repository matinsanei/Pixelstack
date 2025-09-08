"use client";

import { useState, useEffect } from 'react';

const useIsMobile = (query: string = '(max-width: 1023px)') => {
  const [isMatching, setIsMatching] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia(query);
    
    // تنظیم مقدار اولیه به‌درستی در کلاینت
    setIsMatching(mediaQuery.matches);

    const handler = (e: MediaQueryListEvent) => setIsMatching(e.matches);
    
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, [query]);

  return isMatching;
};

export default useIsMobile;