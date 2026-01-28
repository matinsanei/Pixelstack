'use client';

import { useEffect, useState } from 'react';

// این کامپوننت کش مرورگر را بررسی و در صورت لزوم پاک می‌کند
export function CacheBuster() {
  const [showNotification, setShowNotification] = useState(false);
  const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || '1.0.2'; // Changed from 1.0.0

  useEffect(() => {
    const checkVersion = async () => {
      try {
        const storedVersion = localStorage.getItem('app_version');
        
        // اگر نسخه تغییر کرده باشد، کش را پاک کن
        if (storedVersion && storedVersion !== APP_VERSION) {
          console.log('🔄 App version changed, clearing caches...');
          
          // پاک کردن Cache API
          if ('caches' in window) {
            const cacheNames = await caches.keys();
            await Promise.all(
              cacheNames.map(cacheName => caches.delete(cacheName))
            );
            console.log('✅ Cache API cleared');
          }

          // پاک کردن Service Worker
          if ('serviceWorker' in navigator) {
            const registrations = await navigator.serviceWorker.getRegistrations();
            await Promise.all(
              registrations.map(registration => registration.unregister())
            );
            console.log('✅ Service Workers unregistered');
          }

          // ذخیره نسخه جدید
          localStorage.setItem('app_version', APP_VERSION);
          
          // نمایش نوتیفیکیشن
          setShowNotification(true);
          
          // رفرش صفحه بعد از 2 ثانیه
          setTimeout(() => {
            window.location.reload();
          }, 2000);
        } else {
          // اگر نسخه جدید اول بار است، ذخیره کن
          if (!storedVersion) {
            localStorage.setItem('app_version', APP_VERSION);
          }
        }
      } catch (error) {
        console.error('Error checking version:', error);
      }
    };

    checkVersion();
  }, [APP_VERSION]);

  // نمایش نوتیفیکیشن در صورت نیاز به رفرش
  if (showNotification) {
    return (
      <div className="fixed top-4 right-4 left-4 z-[9999] animate-in slide-in-from-top duration-300">
        <div className="bg-blue-600 text-white rounded-lg shadow-lg p-4 max-w-md mx-auto">
          <div className="flex items-center gap-3">
            <div className="animate-spin">
              <svg
                className="w-5 h-5"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
            </div>
            <div>
              <p className="font-semibold">در حال به‌روزرسانی...</p>
              <p className="text-sm opacity-90">نسخه جدید در حال بارگذاری است</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
