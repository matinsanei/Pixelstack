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
        // Primary Colors
        'primary': '#0066CC', // Professional blue
        'primary-50': '#E6F2FF', // Very light blue
        'primary-100': '#CCE5FF', // Light blue
        'primary-200': '#99CCFF', // Medium light blue
        'primary-300': '#66B2FF', // Medium blue
        'primary-400': '#3399FF', // Medium dark blue
        'primary-500': '#0066CC', // Primary blue
        'primary-600': '#0052A3', // Dark blue
        'primary-700': '#003D7A', // Darker blue
        'primary-800': '#002952', // Very dark blue
        'primary-900': '#001429', // Darkest blue
        'primary-foreground': '#FFFFFF', // white

        // Secondary Colors
        'secondary': '#4A5568', // Neutral gray
        'secondary-50': '#F7FAFC', // Very light gray
        'secondary-100': '#EDF2F7', // Light gray
        'secondary-200': '#E2E8F0', // Medium light gray
        'secondary-300': '#CBD5E0', // Medium gray
        'secondary-400': '#A0AEC0', // Medium dark gray
        'secondary-500': '#718096', // Dark gray
        'secondary-600': '#4A5568', // Secondary gray
        'secondary-700': '#2D3748', // Darker gray
        'secondary-800': '#1A202C', // Very dark gray
        'secondary-900': '#171923', // Darkest gray
        'secondary-foreground': '#FFFFFF', // white

        // Accent Colors
        'accent': '#00D4AA', // Vibrant teal
        'accent-50': '#E6FFF9', // Very light teal
        'accent-100': '#CCFFF3', // Light teal
        'accent-200': '#99FFE7', // Medium light teal
        'accent-300': '#66FFDB', // Medium teal
        'accent-400': '#33FFCF', // Medium dark teal
        'accent-500': '#00D4AA', // Accent teal
        'accent-600': '#00AA88', // Dark teal
        'accent-700': '#008066', // Darker teal
        'accent-800': '#005544', // Very dark teal
        'accent-900': '#002B22', // Darkest teal
        'accent-foreground': '#FFFFFF', // white

        // Background Colors
        'background': '#1A1A1A', // Deep charcoal
        'background-50': '#F5F5F5', // Very light gray
        'background-100': '#EBEBEB', // Light gray
        'background-200': '#D6D6D6', // Medium light gray
        'background-300': '#C2C2C2', // Medium gray
        'background-400': '#ADADAD', // Medium dark gray
        'background-500': '#999999', // Dark gray
        'background-600': '#666666', // Darker gray
        'background-700': '#333333', // Very dark gray
        'background-800': '#1A1A1A', // Background charcoal
        'background-900': '#0D0D0D', // Darkest gray

        // Surface Colors
        'surface': '#2D2D2D', // Elevated gray
        'surface-50': '#F8F8F8', // Very light gray
        'surface-100': '#F0F0F0', // Light gray
        'surface-200': '#E0E0E0', // Medium light gray
        'surface-300': '#D1D1D1', // Medium gray
        'surface-400': '#C1C1C1', // Medium dark gray
        'surface-500': '#B2B2B2', // Dark gray
        'surface-600': '#808080', // Darker gray
        'surface-700': '#4D4D4D', // Very dark gray
        'surface-800': '#2D2D2D', // Surface gray
        'surface-900': '#1A1A1A', // Darkest gray

        // Text Colors
        'text-primary': '#FFFFFF', // Pure white
        'text-secondary': '#A0AEC0', // Light gray
        'text-muted': '#718096', // Medium gray
        'text-disabled': '#4A5568', // Dark gray

        // Status Colors
        'success': '#48BB78', // Positive green
        'success-50': '#F0FFF4', // Very light green
        'success-100': '#C6F6D5', // Light green
        'success-200': '#9AE6B4', // Medium light green
        'success-300': '#68D391', // Medium green
        'success-400': '#48BB78', // Success green
        'success-500': '#38A169', // Dark green
        'success-600': '#2F855A', // Darker green
        'success-700': '#276749', // Very dark green
        'success-800': '#22543D', // Darkest green
        'success-900': '#1C4532', // Deepest green
        'success-foreground': '#FFFFFF', // white

        'warning': '#ED8936', // Attention orange
        'warning-50': '#FFFAF0', // Very light orange
        'warning-100': '#FEEBC8', // Light orange
        'warning-200': '#FBD38D', // Medium light orange
        'warning-300': '#F6AD55', // Medium orange
        'warning-400': '#ED8936', // Warning orange
        'warning-500': '#DD6B20', // Dark orange
        'warning-600': '#C05621', // Darker orange
        'warning-700': '#9C4221', // Very dark orange
        'warning-800': '#7B341E', // Darkest orange
        'warning-900': '#652B19', // Deepest orange
        'warning-foreground': '#FFFFFF', // white

        'error': '#F56565', // Critical red
        'error-50': '#FED7D7', // Very light red
        'error-100': '#FEB2B2', // Light red
        'error-200': '#FC8181', // Medium light red
        'error-300': '#F56565', // Error red
        'error-400': '#E53E3E', // Dark red
        'error-500': '#C53030', // Darker red
        'error-600': '#9B2C2C', // Very dark red
        'error-700': '#742A2A', // Darkest red
        'error-800': '#63171B', // Deepest red
        'error-900': '#521B1B', // Ultra deep red
        'error-foreground': '#FFFFFF', // white

        // Border Colors
        'border': 'rgba(255, 255, 255, 0.1)', // Subtle white border
        'border-light': 'rgba(255, 255, 255, 0.05)', // Very subtle border
        'border-medium': 'rgba(255, 255, 255, 0.15)', // Medium border
        'border-strong': 'rgba(255, 255, 255, 0.2)', // Strong border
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
        'sm': '0 2px 4px rgba(0, 0, 0, 0.3)',
        'md': '0 4px 8px rgba(0, 0, 0, 0.35)',
        'lg': '0 8px 16px rgba(0, 0, 0, 0.4)',
        'xl': '0 12px 24px rgba(0, 0, 0, 0.45)',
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