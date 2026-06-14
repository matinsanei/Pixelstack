import React, { useState, useEffect } from "react";
import Icon from "@/shared/ui/AppIcon";

const UserSettings: React.FC = () => {
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [isMounted, setIsMounted] = useState(false);

  // بعد از mount شدن، وضعیت دارک مود را از localStorage می‌خوانیم
  useEffect(() => {
    setIsMounted(true);
    const savedTheme = localStorage.getItem("theme");
    const systemPrefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    
    if (savedTheme === "dark" || (!savedTheme && systemPrefersDark)) {
      setDarkMode(true);
    }
  }, []);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  }, [darkMode]);

  // جلوگیری از هیدریشن mismatch
  if (!isMounted) return null;

  return (
    <div className="flex items-center gap-3 opacity-0 animate-fade-in bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl px-4 py-2 transition-colors duration-300">
      <Icon name="Sun" className="w-4 h-4 text-gray-500 dark:text-gray-400 transition-colors" />
      
      <label className="relative inline-flex items-center cursor-pointer">
        <input
          type="checkbox"
          className="sr-only"
          checked={darkMode}
          onChange={() => setDarkMode(!darkMode)}
        />
        <div className="w-11 h-6 bg-gray-200 dark:bg-gray-700 rounded-full peer transition-colors duration-300 peer-checked:bg-purple-600">
          <div className="absolute top-0.5 left-[2px] bg-white dark:bg-gray-300 border border-gray-300 dark:border-gray-600 rounded-full h-5 w-5 transition-all duration-300 peer-checked:translate-x-full peer-checked:border-white shadow-md"></div>
        </div>
      </label>

      <Icon name="Moon" className="w-4 h-4 text-gray-500 dark:text-gray-400 transition-colors" />
    </div>
  );
};

export default UserSettings;