/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './public/index.html',
  ],
  theme: {
    extend: {
      gridTemplateColumns: {
        'responsive-cards': 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))',
      },
      fontFamily: {
        // NOTE: InterVariable (344KB) was removed — this is a Persian storefront.
        // The --font-inter fallback is now system-ui so existing `font-inter`
        // Tailwind classes still work without loading a separate font file.
        inter: ["system-ui", "Arial", "sans-serif"],
        arad: ["var(--font-arad)", "Vazirmatn", "Tahoma", "sans-serif"],
        estedad: ["var(--font-estedad)", "Vazirmatn", "Tahoma", "sans-serif"],
        // body: AradVF first, then system Persian fonts, then system sans
        body: ["var(--font-arad)", "var(--font-estedad)", "Vazirmatn", "Tahoma", "system-ui", "sans-serif"],
        heading: ["var(--font-arad)", "var(--font-estedad)", "Vazirmatn", "Tahoma", "system-ui", "sans-serif"],
      },
      colors: {
        primary: '#1E40AF',
        'primary-50': '#EFF6FF',
        'primary-100': '#DBEAFE',
        'primary-200': '#BFDBFE',
        'primary-500': '#3B82F6',
        'primary-600': '#2563EB',
        'primary-700': '#1D4ED8',
        'primary-900': '#1E3A8A',
        'primary-foreground': '#FFFFFF',
        secondary: '#64748B',
        'secondary-50': '#F8FAFC',
        'secondary-100': '#F1F5F9',
        'secondary-200': '#E2E8F0',
        'secondary-300': '#CBD5E1',
        'secondary-400': '#94A3B8',
        'secondary-600': '#475569',
        'secondary-700': '#334155',
        'secondary-800': '#1E293B',
        'secondary-900': '#0F172A',
        'secondary-foreground': '#FFFFFF',
        accent: '#3B82F6',
        'accent-50': '#EFF6FF',
        'accent-100': '#DBEAFE',
        'accent-200': '#BFDBFE',
        'accent-300': '#93C5FD',
        'accent-400': '#60A5FA',
        'accent-600': '#2563EB',
        'accent-700': '#1D4ED8',
        'accent-800': '#1E3A8A',
        'accent-900': '#0F172A',
        'accent-foreground': '#FFFFFF',
        background: '#FAFAFA',
        'background-secondary': '#F5F5F5',
        'background-tertiary': '#EEEEEE',
        surface: '#FFFFFF',
        'surface-secondary': '#FEFEFE',
        'surface-tertiary': '#FDFDFD',
        bgCard: '#FFFFFF',
        bgCardHover: '#EFF6FF',
        'text-primary': '#1F2937',
        'text-secondary': '#6B7280',
        'text-tertiary': '#9CA3AF',
        'text-inverse': '#FFFFFF',
        textMain: '#2F3640',
        textSub: '#576574',
        textAccent: '#1D4ED8',
        label: '#576574',
        labelBg: '#E9EAEF',
        feature: '#2F3640',
        featureBg: '#E9EAEF',
        star: '#FBC531',
        starBg: '#FFFBEF',
        success: '#2ECC71',
        'success-50': '#EAFBF1',
        warning: '#FFA800',
        'warning-50': '#FFF4E3',
        error: '#E84118',
        'error-50': '#FDEEEB',
        sold: '#576574',
        soldBg: '#E9EAEF',
        wishlist: '#E84118',
        wishlistInactive: '#A4B0BE',
        wishlistBg: '#ffffffee',
        button: '#3B82F6',
        buttonText: '#FFFFFF',
        buttonGhost: '#E9EAEF',
        buttonGhostText: '#576574',
        buttonRipple: 'rgba(60, 150, 240, 0.27)',
        border: '#E5E7EB',
        borderHover: '#1D4ED8',
        'border-secondary': '#D1D5DB',
        'border-tertiary': '#9CA3AF',
        shadow: 'rgba(29, 78, 216, 0.1)',
        shadowStrong: 'rgba(29, 78, 216, 0.25)',
      },
      fontSize: {
        'fluid-sm': 'clamp(0.75rem, 0.7rem + 0.25vw, 0.875rem)',
        'fluid-base': 'clamp(0.875rem, 0.8rem + 0.375vw, 1rem)',
        'fluid-lg': 'clamp(1rem, 0.9rem + 0.5vw, 1.125rem)',
        'fluid-xl': 'clamp(1.125rem, 1rem + 0.625vw, 1.25rem)',
      },
      boxShadow: {
        'elevation-1': '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
        'elevation-2': '0 1px 3px 0 rgba(0, 0, 0, 0.1)',
        'elevation-3': '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
      },
      borderRadius: {
        sm: '4px',
        md: '6px',
        lg: '8px',
        xl: '12px',
      },
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
        '128': '32rem',
      },
      animation: {
        shimmer: 'shimmer 1.8s infinite linear',
        shine: 'shine 2s infinite linear',
        'fade-in-up': 'fadeInUp 0.7s ease-out forwards',
        'fade-in': 'fadeIn 0.3s ease-out forwards',
        'scale-in': 'scaleIn 0.2s ease-out forwards',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-500px 0' },
          '100%': { backgroundPosition: '500px 0' },
        },
        shine: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
        fadeInUp: {
          '0%': {
            opacity: '0',
            transform: 'translateY(20px)'
          },
          '100%': {
            opacity: '1',
            transform: 'translateY(0)'
          },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        scaleIn: {
          '0%': {
            opacity: '0',
            transform: 'scale(0.8)'
          },
          '100%': {
            opacity: '1',
            transform: 'scale(1)'
          },
        },
      },
      transitionTimingFunction: {
        smooth: 'cubic-bezier(0.4, 0, 0.2, 1)',
      },
      transitionDuration: {
        '150': '150ms',
      },
    },
  },
  plugins: [
    // require('@tailwindcss/typography'),
    require('@tailwindcss/forms'),
    require('@tailwindcss/aspect-ratio'),
  ],
  darkMode: 'class',
};