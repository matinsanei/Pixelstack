/** @type {import('tailwindcss').Config} */
module.exports = {
    // Scoped build: only classes used inside admin-views / artemis-views are
    // generated, and every utility is namespaced under #admin-vip-embed so
    // Payload's own admin styles are never affected (preflight disabled).
    // Theme tokens mirror artemis-electron/tailwind.config.js (colors are
    // CSS vars defined in src/artemis-views/styles/artemis-theme.css).
    content: ['./src/admin-views/**/*.{js,jsx,ts,tsx}', './src/artemis-views/**/*.{js,jsx,ts,tsx}'],
    darkMode: 'class',
    important: '#admin-vip-embed',
    corePlugins: {
        preflight: false,
    },
    theme: {
        extend: {
            colors: {
                border: 'var(--color-border)',
                input: 'var(--color-input)',
                ring: 'var(--color-ring)',
                background: 'var(--color-background)',
                foreground: 'var(--color-foreground)',
                gray: {
                    750: '#2d3748',
                    850: '#1a202e',
                },
                primary: {
                    DEFAULT: 'var(--color-primary)',
                    foreground: 'var(--color-primary-foreground)',
                },
                secondary: {
                    DEFAULT: 'var(--color-secondary)',
                    foreground: 'var(--color-secondary-foreground)',
                },
                destructive: {
                    DEFAULT: 'var(--color-destructive)',
                    foreground: 'var(--color-destructive-foreground)',
                },
                muted: {
                    DEFAULT: 'var(--color-muted)',
                    foreground: 'var(--color-muted-foreground)',
                },
                accent: {
                    DEFAULT: 'var(--color-accent)',
                    foreground: 'var(--color-accent-foreground)',
                },
                popover: {
                    DEFAULT: 'var(--color-popover)',
                    foreground: 'var(--color-popover-foreground)',
                },
                card: {
                    DEFAULT: 'var(--color-card)',
                    foreground: 'var(--color-card-foreground)',
                },
                success: {
                    DEFAULT: 'var(--color-success)',
                    foreground: 'var(--color-success-foreground)',
                },
                warning: {
                    DEFAULT: 'var(--color-warning)',
                    foreground: 'var(--color-warning-foreground)',
                },
                error: {
                    DEFAULT: 'var(--color-error)',
                    foreground: 'var(--color-error-foreground)',
                },
                workspace: {
                    surface: 'var(--color-workspace-surface)',
                    panel: 'var(--color-workspace-panel)',
                    border: 'var(--color-workspace-border)',
                    hover: 'var(--color-workspace-hover)',
                },
            },
            borderRadius: {
                lg: 'var(--radius-lg)',
                md: 'var(--radius-base)',
                sm: 'var(--radius-sm)',
            },
            fontFamily: {
                sans: ['Inter', 'system-ui', 'sans-serif'],
                mono: ['JetBrains Mono', 'Consolas', 'Monaco', 'monospace'],
            },
            spacing: {
                18: '4.5rem',
                88: '22rem',
                112: '28rem',
                128: '32rem',
            },
            boxShadow: {
                sm: 'var(--shadow-sm)',
                DEFAULT: 'var(--shadow-base)',
                md: 'var(--shadow-md)',
                lg: 'var(--shadow-lg)',
                xl: 'var(--shadow-xl)',
                floating: 'var(--shadow-floating)',
                workspace: 'var(--shadow-base)',
            },
            animation: {
                'accordion-down': 'accordion-down 0.2s ease-out',
                'accordion-up': 'accordion-up 0.2s ease-out',
                'fade-in': 'fadeIn 0.2s ease-out',
                'slide-up': 'slideUp 0.2s ease-out',
                'scale-in': 'scaleIn 0.15s ease-out',
                'slide-in-right': 'slideInRight 0.3s ease-out',
                'slide-out-right': 'slideOutRight 0.3s ease-in',
            },
            keyframes: {
                'accordion-down': {
                    from: { height: '0' },
                    to: { height: 'var(--radix-accordion-content-height)' },
                },
                'accordion-up': {
                    from: { height: 'var(--radix-accordion-content-height)' },
                    to: { height: '0' },
                },
                fadeIn: {
                    from: { opacity: '0' },
                    to: { opacity: '1' },
                },
                slideUp: {
                    from: { opacity: '0', transform: 'translateY(10px)' },
                    to: { opacity: '1', transform: 'translateY(0)' },
                },
                scaleIn: {
                    from: { opacity: '0', transform: 'scale(0.95)' },
                    to: { opacity: '1', transform: 'scale(1)' },
                },
                slideInRight: {
                    from: { transform: 'translateX(100%)' },
                    to: { transform: 'translateX(0)' },
                },
                slideOutRight: {
                    from: { transform: 'translateX(0)' },
                    to: { transform: 'translateX(100%)' },
                },
            },
            transitionTimingFunction: {
                workspace: 'cubic-bezier(0.4, 0, 0.2, 1)',
            },
            zIndex: {
                40: '40',
                50: '50',
                60: '60',
                100: '100',
                200: '200',
                300: '300',
            },
            screens: {
                xs: '475px',
            },
        },
    },
    plugins: [],
}
