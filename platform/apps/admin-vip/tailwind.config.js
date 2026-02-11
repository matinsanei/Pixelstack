/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
    "./public/index.html"
  ],
  theme: {
    extend: {
      fontFamily: {
        'body': ['Estedad', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        'heading': ['Estedad', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        'caption': ['-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        'data': ['ui-monospace', 'SFMono-Regular', 'Consolas', 'Liberation Mono', 'Menlo', 'monospace'],
      },
      colors: {
        // Primary Colors - Professional Blue
        'primary': '#1e40af', // Blue 800 - Strong professional
        'primary-50': '#eff6ff', // Blue 50
        'primary-100': '#dbeafe', // Blue 100
        'primary-200': '#bfdbfe', // Blue 200
        'primary-300': '#93c5fd', // Blue 300
        'primary-400': '#60a5fa', // Blue 400
        'primary-500': '#3b82f6', // Blue 500
        'primary-600': '#2563eb', // Blue 600
        'primary-700': '#1d4ed8', // Blue 700
        'primary-800': '#1e40af', // Blue 800
        'primary-900': '#1e3a8a', // Blue 900
        'primary-foreground': '#FFFFFF', // white

        // Secondary Colors - Neutral grays
        'secondary': '#64748b', // Slate 500
        'secondary-50': '#f8fafc', // Very light
        'secondary-100': '#f1f5f9', // Light
        'secondary-200': '#e2e8f0', // Medium light
        'secondary-300': '#cbd5e1', // Medium
        'secondary-400': '#94a3b8', // Medium dark
        'secondary-500': '#64748b', // Base
        'secondary-600': '#475569', // Dark
        'secondary-700': '#334155', // Darker
        'secondary-800': '#1e293b', // Very dark
        'secondary-900': '#0f172a', // Darkest
        'secondary-foreground': '#FFFFFF', // white

        // Accent Colors - Vibrant Cyan/Teal
        'accent': '#06b6d4', // Cyan 500
        'accent-50': '#ecfeff', // Cyan 50
        'accent-100': '#cffafe', // Cyan 100
        'accent-200': '#a5f3fc', // Cyan 200
        'accent-300': '#67e8f9', // Cyan 300
        'accent-400': '#22d3ee', // Cyan 400
        'accent-500': '#06b6d4', // Cyan 500
        'accent-600': '#0891b2', // Cyan 600
        'accent-700': '#0e7490', // Cyan 700
        'accent-800': '#155e75', // Cyan 800
        'accent-900': '#164e63', // Cyan 900
        'accent-foreground': '#FFFFFF', // white

        // Background Colors - Darker gray for better contrast
        'background': '#e2e8f0', // Slate 200 - Much darker background for strong card contrast
        'background-50': '#ffffff', // Pure white
        'background-100': '#f8fafc', // Slate 50
        'background-200': '#f1f5f9', // Slate 100
        'background-300': '#e2e8f0', // Slate 200
        'background-400': '#cbd5e1', // Slate 300
        'background-500': '#94a3b8', // Slate 400
        'background-600': '#64748b', // Slate 500
        'background-700': '#475569', // Slate 600
        'background-800': '#334155', // Slate 700
        'background-900': '#1e293b', // Slate 800

        // Surface Colors - White cards
        'surface': '#ffffff', // Pure white for main cards
        'surface-50': '#ffffff', // White
        'surface-100': '#fafbfc', // Slightly off-white
        'surface-200': '#f5f7fa', // Very light gray for nested
        'surface-300': '#e2e8f0', // Light border/divider
        'surface-400': '#cbd5e1', // Medium
        'surface-500': '#94a3b8', // Medium dark
        'surface-600': '#64748b', // Dark
        'surface-700': '#f5f7fa', // Light gray for inputs/secondary surfaces
        'surface-800': '#334155', // Very dark
        'surface-900': '#1e293b', // Darkest

        // Text Colors - High contrast
        'text-primary': '#0f172a', // Slate 900 - Primary text
        'text-secondary': '#334155', // Slate 700 - Secondary text
        'text-muted': '#64748b', // Slate 500 - Muted text
        'text-disabled': '#94a3b8', // Slate 400 - Disabled text

        // Status Colors - Bright and clear
        'success': '#22c55e', // Green 500 - Vibrant success
        'success-50': '#f0fdf4', // Green 50
        'success-100': '#dcfce7', // Green 100
        'success-200': '#bbf7d0', // Green 200
        'success-300': '#86efac', // Green 300
        'success-400': '#4ade80', // Green 400
        'success-500': '#22c55e', // Green 500
        'success-600': '#16a34a', // Green 600
        'success-700': '#15803d', // Green 700
        'success-800': '#166534', // Green 800
        'success-900': '#14532d', // Green 900
        'success-foreground': '#FFFFFF', // white

        'warning': '#f59e0b', // Amber 500 - Clear warning
        'warning-50': '#fffbeb', // Amber 50
        'warning-100': '#fef3c7', // Amber 100
        'warning-200': '#fde68a', // Amber 200
        'warning-300': '#fcd34d', // Amber 300
        'warning-400': '#fbbf24', // Amber 400
        'warning-500': '#f59e0b', // Amber 500
        'warning-600': '#d97706', // Amber 600
        'warning-700': '#b45309', // Amber 700
        'warning-800': '#92400e', // Amber 800
        'warning-900': '#78350f', // Amber 900
        'warning-foreground': '#FFFFFF', // white

        'error': '#ef4444', // Red 500 - Clear error
        'error-50': '#fef2f2', // Red 50
        'error-100': '#fee2e2', // Red 100
        'error-200': '#fecaca', // Red 200
        'error-300': '#fca5a5', // Red 300
        'error-400': '#f87171', // Red 400
        'error-500': '#ef4444', // Red 500
        'error-600': '#dc2626', // Red 600
        'error-700': '#b91c1c', // Red 700
        'error-800': '#991b1b', // Red 800
        'error-900': '#7f1d1d', // Red 900
        'error-foreground': '#FFFFFF', // white

        'info': '#3b82f6', // Blue 500 - Info
        'info-50': '#eff6ff', // Blue 50
        'info-100': '#dbeafe', // Blue 100
        'info-200': '#bfdbfe', // Blue 200
        'info-300': '#93c5fd', // Blue 300
        'info-400': '#60a5fa', // Blue 400
        'info-500': '#3b82f6', // Blue 500
        'info-600': '#2563eb', // Blue 600
        'info-700': '#1d4ed8', // Blue 700
        'info-800': '#1e40af', // Blue 800
        'info-900': '#1e3a8a', // Blue 900

        // Chart Colors - Vibrant, distinct, professional
        'chart-1': '#3b82f6', // Blue 500 - Primary chart color
        'chart-2': '#22c55e', // Green 500 - Success/Growth
        'chart-3': '#f59e0b', // Amber 500 - Warning/Attention
        'chart-4': '#ef4444', // Red 500 - Alert/Decrease
        'chart-5': '#8b5cf6', // Violet 500 - Special
        'chart-6': '#ec4899', // Pink 500 - Highlight
        'chart-7': '#06b6d4', // Cyan 500 - Info
        'chart-8': '#f97316', // Orange 500 - Secondary alert

        // Border Colors - Subtle but visible
        'border': '#e2e8f0', // Slate 200 - Default border
        'border-light': '#f1f5f9', // Slate 100 - Light border
        'border-medium': '#cbd5e1', // Slate 300 - Medium border
        'border-strong': '#94a3b8', // Slate 400 - Strong border
      },
      // ...existing code...
      fontSize: {
        'xs': ['0.75rem', { lineHeight: '1rem' }],
        'sm': ['0.875rem', { lineHeight: '1.25rem' }],
        'base': ['1rem', { lineHeight: '1.5rem' }],
        'lg': ['1.125rem', { lineHeight: '1.75rem' }],
        'xl': ['1.25rem', { lineHeight: '1.75rem' }],
        '2xl': ['1.5rem', { lineHeight: '2rem' }],
        '3xl': ['1.875rem', { lineHeight: '2.25rem' }],
        '4xl': ['2.25rem', { lineHeight: '2.5rem' }],
        '5xl': ['3rem', { lineHeight: '1' }],
        '6xl': ['3.75rem', { lineHeight: '1' }],
      },
      boxShadow: {
        'sm': '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        'md': '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
        'lg': '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
        'xl': '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
      },
      animation: {
        'pulse-subtle': 'pulse-subtle 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in': 'fadeIn 200ms ease-out',
        'slide-in': 'slideIn 300ms ease-in-out',
        'blob': 'blob 7s infinite',
      },
      keyframes: {
        'pulse-subtle': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.8' },
        },
        'fadeIn': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'slideIn': {
          '0%': { transform: 'translateY(-10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        'blob': {
          '0%': { transform: 'translate(0px, 0px) scale(1)' },
          '33%': { transform: 'translate(30px, -50px) scale(1.1)' },
          '66%': { transform: 'translate(-20px, 20px) scale(0.9)' },
          '100%': { transform: 'translate(0px, 0px) scale(1)' },
        },
      },
      animationDelay: {
        '2000': '2s',
        '4000': '4s',
      },
      transitionTimingFunction: {
        'ease-out': 'cubic-bezier(0, 0, 0.2, 1)',
        'ease-in-out': 'cubic-bezier(0.4, 0, 0.2, 1)',
      },
      transitionDuration: {
        '200': '200ms',
        '300': '300ms',
      },
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
        '128': '32rem',
      },
      zIndex: {
        '1000': '1000',
        '1100': '1100',
        '1200': '1200',
      },
    },
  },
  plugins: [
    require('@tailwindcss/typography'),
    require('@tailwindcss/forms'),
    require('tailwindcss-animate'),
    function({ addUtilities }) {
      const newUtilities = {
        '.animation-delay-2000': {
          'animation-delay': '2s',
        },
        '.animation-delay-4000': {
          'animation-delay': '4s',
        },
      }
      addUtilities(newUtilities)
    },
  ],
}