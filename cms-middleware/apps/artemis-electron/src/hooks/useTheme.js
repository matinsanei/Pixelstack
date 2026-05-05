// src/hooks/useTheme.js
import { useState, useEffect, useCallback } from 'react';
import { themes, getThemeById, defaultTheme } from '../themes/index';

export const useTheme = () => {
  const [themeId, setThemeId] = useState(() => {
    return localStorage.getItem('artemis-theme-id') || defaultTheme.id;
  });
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return localStorage.getItem('artemis-dark-mode') === 'true';
  });

  const applyVariables = useCallback((theme, dark) => {
    const root = document.documentElement;
    let vars = {};

    // تعیین منبع متغیرها: ساختار جدید یا قدیمی
    if (theme.light && theme.dark) {
      vars = dark ? theme.dark : theme.light;
    } else if (theme.variables) {
      vars = theme.variables; // ساختار قدیمی تغییر dark/light نمی‌کند (شما باید کلاس dark را جدا مدیریت کنید)
    }
    // اعمال متغیرها
    Object.entries(vars).forEach(([key, value]) => {
      root.style.setProperty(key, value);
    });

    if (dark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, []);

  const changeTheme = useCallback((newThemeId) => {
    const theme = getThemeById(newThemeId);
    if (!theme) return;
    setThemeId(newThemeId);
    localStorage.setItem('artemis-theme-id', newThemeId);
    applyVariables(theme, isDarkMode);
  }, [isDarkMode, applyVariables]);

  const toggleDarkMode = useCallback(() => {
    setIsDarkMode(prev => {
      const newDark = !prev;
      localStorage.setItem('artemis-dark-mode', String(newDark));
      const theme = getThemeById(themeId) || defaultTheme;
      applyVariables(theme, newDark);
      return newDark;
    });
  }, [themeId, applyVariables]);

  useEffect(() => {
    const theme = getThemeById(themeId) || defaultTheme;
    applyVariables(theme, isDarkMode);
  }, [themeId, isDarkMode, applyVariables]);

  return {
    themeId,
    isDarkMode,
    changeTheme,
    toggleDarkMode,
    themes,
  };
};