// src/hooks/useTheme.js
import { useState, useEffect, useCallback } from 'react';
import { themes, getThemeById, defaultTheme } from '../themes/index';

export const useTheme = () => {
  const [themeId, setThemeId] = useState(() => {
    return localStorage.getItem('artemis-theme-id') || defaultTheme.id;
  });

  const [isDarkMode, setIsDarkMode] = useState(() => {
    const savedNew = localStorage.getItem('artemis-dark-mode');
    if (savedNew !== null) {
      return savedNew === 'true';
    }

    const savedOld = localStorage.getItem('darkMode');
    if (savedOld !== null) {
      try {
        const isDark = JSON.parse(savedOld);
        localStorage.setItem('artemis-dark-mode', String(isDark));
        localStorage.removeItem('darkMode');
        return isDark;
      } catch {
        localStorage.removeItem('darkMode');
      }
    }

    if (window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }

    return true;
  });

  const applyVariables = useCallback((theme, dark) => {
    const root = document.documentElement;
    let vars = {};

    if (theme.light && theme.dark) {
      vars = dark ? theme.dark : theme.light;
    } else if (theme.variables) {
      vars = theme.variables;
    }

    const allThemeVariableNames = new Set();
    themes.forEach(t => {
      const v = t.light || t.variables || {};
      Object.keys(v).forEach(k => allThemeVariableNames.add(k));
    });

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

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    const handleChange = (e) => {
      const userSet = localStorage.getItem('artemis-dark-mode');
      if (userSet === null) {
        setIsDarkMode(e.matches);
      }
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  return {
    themeId,
    isDarkMode,
    changeTheme,
    toggleDarkMode,
    themes,
  };
};