import React from 'react';

interface LanguageSwitcherProps {
  currentLocale: string;
}

export default function LanguageSwitcher({ currentLocale }: LanguageSwitcherProps) {
  const toggleLocale = () => {
    const nextLocale = currentLocale === 'fa' ? 'en' : 'fa';
    if (typeof window !== 'undefined') {
      const pathname = window.location.pathname;
      // Replace /fa with /en or /en with /fa at the start of pathname
      let newPath = pathname;
      if (pathname.startsWith('/fa')) {
        newPath = pathname.replace(/^\/fa/, `/${nextLocale}`);
      } else if (pathname.startsWith('/en')) {
        newPath = pathname.replace(/^\/en/, `/${nextLocale}`);
      } else {
        newPath = `/${nextLocale}${pathname}`;
      }
      window.location.href = `${newPath}${window.location.search}`;
    }
  };

  return (
    <button
      onClick={toggleLocale}
      className="w-[36px] h-[36px] flex items-center justify-center rounded-xl
                 bg-zinc-100 dark:bg-zinc-800
                 hover:bg-zinc-200 dark:hover:bg-zinc-700
                 border border-zinc-300/60 dark:border-zinc-600/60
                 transition-all duration-200 shadow-sm text-xs font-bold
                 text-zinc-700 dark:text-zinc-200"
      aria-label={currentLocale === 'fa' ? 'Switch to English' : 'تغییر به فارسی'}
      title={currentLocale === 'fa' ? 'English' : 'فارسی'}
    >
      {currentLocale === 'fa' ? 'EN' : 'FA'}
    </button>
  );
}
