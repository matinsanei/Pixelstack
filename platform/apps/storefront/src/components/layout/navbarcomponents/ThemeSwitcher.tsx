import React, { useState, useEffect } from 'react';
import { Sun, Moon } from 'lucide-react';

export default function ThemeSwitcher() {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  };

  return (
    <button
      onClick={toggleTheme}
      className="w-[36px] h-[36px] flex items-center justify-center rounded-xl
                 bg-zinc-100 dark:bg-zinc-800
                 hover:bg-zinc-200 dark:hover:bg-zinc-700
                 border border-zinc-300/60 dark:border-zinc-600/60
                 transition-all duration-200 shadow-sm text-zinc-700 dark:text-zinc-200"
      aria-label="Toggle theme"
      title="Toggle dark/light mode"
    >
      {isDark ? <Sun className="w-4 h-4 text-zinc-200" /> : <Moon className="w-4 h-4 text-zinc-700" />}
    </button>
  );
}
