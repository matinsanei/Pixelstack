"use client";

import React, { useState, useEffect } from "react";
import Icon from "@/shared/ui/AppIcon";

const ThemeSwitcher: React.FC = () => {
  // Initialize with null to avoid SSR mismatch; will update after mount
  const [isDarkMode, setIsDarkMode] = useState<boolean | null>(null);
  const [isClient, setIsClient] = useState(false);

  // Mark as client after hydration
  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    // Only run on client after mount
    if (isClient) {
      const isDark = document.documentElement.classList.contains("dark");
      setIsDarkMode(isDark);

      // Optional: Sync with system preference or localStorage.
      // Hard-dark default: unset means dark (social contract).
      const storedTheme = localStorage.getItem("theme");
      const initialTheme = storedTheme
        ? storedTheme === "dark"
        : true;
      setIsDarkMode(initialTheme);
      document.documentElement.classList.toggle("dark", initialTheme);
    }
  }, [isClient]);

  const toggleTheme = () => {
    const newIsDarkMode = !isDarkMode;
    setIsDarkMode(newIsDarkMode);
    document.documentElement.classList.toggle("dark", newIsDarkMode);
    if (isClient) {
      localStorage.setItem("theme", newIsDarkMode ? "dark" : "light");
    }
  };

  // Render nothing or a fallback during SSR to avoid mismatch
  if (isDarkMode === null) {
      return (
      <button
        className="p-2 rounded-xl 
                 bg-gray-100 dark:bg-zinc-700 
                 border border-gray-300/60 dark:border-zinc-600/60
                 transition-all duration-200 shadow-sm"
        aria-label="Toggle theme"
        disabled
      >
        <Icon name="Sun" size={18} className="text-gray-900 dark:text-zinc-200" />
      </button>
    );
  }

  return (
    <button
      onClick={toggleTheme}
      className="p-2 rounded-xl 
               bg-gray-100 dark:bg-zinc-700 
               hover:bg-gray-200 dark:hover:bg-zinc-700 
               border border-gray-300/60 dark:border-zinc-600/60
               transition-all duration-200 shadow-sm"
      aria-label="Toggle theme"
    >
      <Icon
        name={isDarkMode ? "Sun" : "Moon"}
        size={18}
        className="text-gray-900 dark:text-zinc-200"
      />
    </button>
  );
};

export default ThemeSwitcher;