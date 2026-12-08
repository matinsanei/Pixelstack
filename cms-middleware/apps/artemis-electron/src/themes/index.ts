// src/themes/index.ts
export interface ThemeVariables {
  [key: string]: string;
}

export interface Theme {
  id: string;
  name: string;
  // Support both old and new formats
  variables?: ThemeVariables;          // old
  light?: ThemeVariables;              // new
  dark?: ThemeVariables;               // new
}

const themeModules: Record<string, { default: Theme }> = import.meta.glob('./*.json', { eager: true });

export const themes: Theme[] = Object.values(themeModules).map((mod) => mod.default);

export const getThemeById = (id: string): Theme | null => {
  return themes.find((t) => t.id === id) || null;
};

export const defaultTheme: Theme = themes.find((t) => t.id === 'default') || themes[0];