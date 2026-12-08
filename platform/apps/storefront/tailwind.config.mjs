/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        arad: ['Arad', 'Estedad', 'Vazirmatn', 'sans-serif'],
        inter: ['Inter', 'sans-serif'],
        body: ['Arad', 'Estedad', 'Vazirmatn', 'Inter', 'sans-serif'],
        heading: ['Arad', 'Estedad', 'Vazirmatn', 'Inter', 'sans-serif'],
      },
      colors: {
        theme: {
          primary: 'var(--color-primary)',
          'primary-hover': 'var(--color-primary-hover)',
          secondary: 'var(--color-secondary)',
          background: 'var(--color-background)',
          surface: 'var(--color-surface)',
          card: 'var(--color-surface-card)',
          hover: 'var(--color-surface-hover)',
          border: 'var(--color-border)',
          'text-main': 'var(--color-text-primary)',
          'text-sub': 'var(--color-text-secondary)',
          'text-muted': 'var(--color-text-muted)',
        },
      },
    },
  },
  plugins: [],
};
