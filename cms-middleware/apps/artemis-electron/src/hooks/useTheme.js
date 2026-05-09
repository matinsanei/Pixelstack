// src/hooks/useTheme.js
import { useState, useEffect, useCallback } from 'react';
import { themes, getThemeById, defaultTheme } from '../themes/index';

export const useTheme = () => {
  // ۱. مقدار اولیه themeId: از localStorage یا default
  const [themeId, setThemeId] = useState(() => {
    return localStorage.getItem('artemis-theme-id') || defaultTheme.id;
  });

  // ۲. مقدار اولیه isDarkMode با migration از کلید قدیمی darkMode
  const [isDarkMode, setIsDarkMode] = useState(() => {
    // اولویت ۱: کلید جدید artemis-dark-mode
    const savedNew = localStorage.getItem('artemis-dark-mode');
    if (savedNew !== null) {
      return savedNew === 'true';
    }

    // اولویت ۲: migration از کلید قدیمی darkMode
    const savedOld = localStorage.getItem('darkMode');
    if (savedOld !== null) {
      try {
        const isDark = JSON.parse(savedOld);
        // انتقال به کلید جدید
        localStorage.setItem('artemis-dark-mode', String(isDark));
        // پاک کردن کلید قدیمی (اختیاری)
        localStorage.removeItem('darkMode');
        return isDark;
      } catch {
        // اگر parse نشد، کلید قدیمی رو پاک کن
        localStorage.removeItem('darkMode');
      }
    }

    // اولویت ۳: system preference
    if (window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }

    // اولویت ۴: پیش‌فرض دارک مود
    return true;
  });

  // ۳. تابع اصلی اعمال متغیرها
  const applyVariables = useCallback((theme, dark) => {
    const root = document.documentElement;
    let vars = {};

    // تعیین منبع متغیرها: ساختار جدید یا قدیمی
    if (theme.light && theme.dark) {
      vars = dark ? theme.dark : theme.light;
    } else if (theme.variables) {
      vars = theme.variables; // ساختار قدیمی: dark/light در CSS کلاس dark هندل می‌شه
    }

    // پاک کردن متغیرهای قبلی (اختیاری - برای تمیز کاری)
    // می‌تونی این بخش رو حذف کنی اگر مطمئنی همیشه همه متغیرها overwrite می‌شن
    const allThemeVariableNames = new Set();
    themes.forEach(t => {
      const v = t.light || t.variables || {};
      Object.keys(v).forEach(k => allThemeVariableNames.add(k));
    });

    // اعمال متغیرهای جدید
    Object.entries(vars).forEach(([key, value]) => {
      root.style.setProperty(key, value);
    });

    // مدیریت کلاس dark
    if (dark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, []);

  // ۴. تغییر تم
  const changeTheme = useCallback((newThemeId) => {
    const theme = getThemeById(newThemeId);
    if (!theme) return;
    
    setThemeId(newThemeId);
    localStorage.setItem('artemis-theme-id', newThemeId);
    applyVariables(theme, isDarkMode);
  }, [isDarkMode, applyVariables]);

  // ۵. تغییر حالت تاریک/روشن
  const toggleDarkMode = useCallback(() => {
    setIsDarkMode(prev => {
      const newDark = !prev;
      localStorage.setItem('artemis-dark-mode', String(newDark));
      
      const theme = getThemeById(themeId) || defaultTheme;
      applyVariables(theme, newDark);
      
      return newDark;
    });
  }, [themeId, applyVariables]);

  // ۶. اعمال اولیه روی mount و با هر تغییر themeId یا isDarkMode
  useEffect(() => {
    const theme = getThemeById(themeId) || defaultTheme;
    applyVariables(theme, isDarkMode);
  }, [themeId, isDarkMode, applyVariables]);

  // ۷. گوش دادن به تغییرات system preference (اختیاری)
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    const handleChange = (e) => {
      // فقط اگر کاربر قبلاً dark mode رو دستی تنظیم نکرده باشه
      const userSet = localStorage.getItem('artemis-dark-mode');
      if (userSet === null) {
        setIsDarkMode(e.matches);
      }
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  // ۸. خروجی هوک
  return {
    themeId,
    isDarkMode,
    changeTheme,
    toggleDarkMode,
    themes,
  };
};