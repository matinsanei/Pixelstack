"use client";

import React, { useState, useEffect } from "react";
import Icon from "@/components/AppIcon";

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

      // Optional: Sync with system preference or localStorage
      const storedTheme = localStorage.getItem("theme");
      const initialTheme = storedTheme
        ? storedTheme === "dark"
        : false;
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
                 bg-gray-100 dark:bg-gray-900 
                 border border-gray-300/60 dark:border-gray-700/60
                 transition-all duration-200 shadow-sm"
        aria-label="Toggle theme"
        disabled
      >
        <Icon name="Sun" size={18} className="text-gray-900 dark:text-gray-100" />
      </button>
    );
  }

  return (
    <button
      onClick={toggleTheme}
      className="p-2 rounded-xl 
               bg-gray-100 dark:bg-gray-900 
               hover:bg-gray-200 dark:hover:bg-gray-800 
               border border-gray-300/60 dark:border-gray-700/60
               transition-all duration-200 shadow-sm"
      aria-label="Toggle theme"
    >
      <Icon
        name={isDarkMode ? "Sun" : "Moon"}
        size={18}
        className="text-gray-900 dark:text-gray-100"
      />
    </button>
  );
};

export default ThemeSwitcher;