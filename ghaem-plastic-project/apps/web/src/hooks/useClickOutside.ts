"use client";

import { useEffect, RefObject } from 'react';

// یک نوع داده‌ای برای رویدادها تا از تکرار کد جلوگیری شود
type HandledEvent = MouseEvent | TouchEvent;

export const useClickOutside = (
  // ✅ اصلاح اصلی: به تایپ ref اجازه داده شد که null هم باشد
  ref: RefObject<HTMLElement | null>, 
  handler: (event: HandledEvent) => void
) => {
  useEffect(() => {
    const listener = (event: HandledEvent) => {
      // اگر ref وجود نداشت یا کلیک داخل المان ref بود، کاری انجام نده
      if (!ref.current || ref.current.contains(event.target as Node)) {
        return;
      }
      handler(event);
    };

    document.addEventListener('mousedown', listener);
    document.addEventListener('touchstart', listener);

    return () => {
      document.removeEventListener('mousedown', listener);
      document.removeEventListener('touchstart', listener);
    };
  }, [ref, handler]); // dependency array صحیح است
};