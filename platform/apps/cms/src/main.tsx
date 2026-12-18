// Polyfill process in module scope before anything else runs
if (typeof window !== 'undefined') {
  (window as any).process = (window as any).process || {};
  (window as any).process.env = {
    NODE_ENV: 'development',
    STRAPI_ADMIN_BACKEND_URL: '',
    STRAPI_ADMIN_AUTH_COOKIE_NAME: 'jwtToken',
    STRAPI_ADMIN_AUTH_COOKIE_PATH: '/',
    STRAPI_ADMIN_AUTH_COOKIE_DOMAIN: '',
    STRAPI_TELEMETRY_DISABLED: 'true',
    ...((window as any).process.env || {}),
  };
  (window as any).process.platform = 'browser';
  (window as any).process.version = 'v20.0.0';
  (window as any).global = window;

  // Silence known third-party a11y & dev noise from Radix UI / Strapi
  const _origError = console.error;
  console.error = function (...args: any[]) {
    if (
      typeof args[0] === 'string' &&
      (args[0].includes('requires a `DialogTitle`') ||
        (args[0].includes('DialogTitle') && args[0].includes('radix-ui')))
    ) {
      return;
    }
    _origError.apply(console, args);
  };

  const _origWarn = console.warn;
  console.warn = function (...args: any[]) {
    if (
      typeof args[0] === 'string' &&
      (args[0].includes('Missing `Description`') ||
        args[0].includes('aria-describedby') ||
        args[0].includes('useRBAC: The first argument should be an array of permissions') ||
        args[0].includes('React Router Future Flag Warning'))
    ) {
      return;
    }
    _origWarn.apply(console, args);
  };
}

import { renderAdmin } from '@strapi/admin/strapi-admin';
import contentManager from '@strapi/content-manager/strapi-admin';
import contentTypeBuilder from '@strapi/content-type-builder/strapi-admin';
import upload from '@strapi/upload/strapi-admin';

// Default to Sara Studio sage-green light theme if not previously chosen
if (typeof window !== 'undefined' && !localStorage.getItem('STRAPI_THEME')) {
  localStorage.setItem('STRAPI_THEME', 'light');
}

// Sara Studio Sage Green & Cream Light Theme
const customLightTheme = {
  colors: {
    // Surface backgrounds - Warm Cream cards over Sage Green (#94ad6c) canvas
    neutral0: '#fbf9f2',      // Primary card, panel, modal background
    neutral100: '#94ad6c',    // Global app page background (Sara Studio sage green)
    neutral150: '#f1eee2',    // Elevated surfaces, input hover states
    neutral200: '#dcd7c5',    // Subtle borders & dividers
    neutral300: '#b7b29e',    // Secondary borders
    neutral400: '#7a7d72',    // Placeholder text, icons
    neutral500: '#5e6256',    // Muted labels, secondary descriptions
    neutral600: '#3f4439',    // Body text
    neutral700: '#272c22',    // Emphasized body text
    neutral800: '#1d2219',    // Headings
    neutral900: '#181c14',    // Main headings
    neutral1000: '#000000',   // Maximum contrast text

    // Primary - Sara Studio Sage / Olive Green
    primary100: '#edf3e2',    // Soft sage badge background
    primary200: '#d7e4c2',    // Soft sage outline
    primary500: '#94ad6c',    // Sage interactive hover
    primary600: '#647d3f',    // Deep sage primary action buttons
    primary700: '#4f6430',    // Active / pressed primary

    // Button colors
    buttonPrimary500: '#7b9653',
    buttonPrimary600: '#647d3f',
    buttonNeutral0: '#fbf9f2',

    // Success - Emerald
    success100: '#dafbe1',
    success200: '#aceebb',
    success500: '#2ea043',
    success600: '#238636',
    success700: '#1a7f37',

    // Danger - Vibrant Red
    danger100: '#ffebe9',
    danger200: '#ffcecb',
    danger500: '#cf222e',
    danger600: '#a40e26',
    danger700: '#67060c',

    // Warning - Warm Gold
    warning100: '#fff8c5',
    warning200: '#fae17d',
    warning500: '#bf8700',
    warning600: '#9a6700',
    warning700: '#7d4e00',

    // Alternative - Soft Sage
    alternative100: '#edf3e2',
    alternative200: '#d7e4c2',
    alternative500: '#94ad6c',
    alternative600: '#647d3f',
    alternative700: '#4f6430',

    // Secondary - Slate Gray
    secondary100: '#f6f8fa',
    secondary200: '#eaeef2',
    secondary500: '#6e7781',
    secondary600: '#424a53',
    secondary700: '#24292f',
  },
  shadows: {
    tableShadow: '0 1px 3px 0 rgba(31, 35, 40, 0.12), 0 1px 2px -1px rgba(31, 35, 40, 0.12)',
    popupShadow: '0 8px 24px 0 rgba(31, 35, 40, 0.16), 0 2px 6px 0 rgba(31, 35, 40, 0.08)',
    filterShadow: '0 1px 3px rgba(31, 35, 40, 0.08)',
  },
};

// Deep Sage Forest Dark Theme with Sara Studio Sage Green Accents
const customDarkTheme = {
  colors: {
    // Surface backgrounds - Deep Sage Charcoal
    neutral0: '#2b3520',      // Primary card, panel, modal background
    neutral100: '#222a19',    // Global app page background
    neutral150: '#354227',    // Elevated surfaces, input background, hover states
    neutral200: '#455634',    // Sharp subtle borders & dividers
    neutral300: '#576c42',    // Secondary borders / inactive tabs
    neutral400: '#879873',    // Placeholder text, muted icons
    neutral500: '#a3b38f',    // Muted labels, secondary descriptions
    neutral600: '#d3dcc7',    // Regular body text
    neutral700: '#ebf0e4',    // High contrast body text
    neutral800: '#f4f7ef',    // Subheadings and emphasized text
    neutral900: '#fbf9f2',    // Main headings (warm cream)
    neutral1000: '#ffffff',   // Maximum contrast text

    // Primary - Sara Studio Sage Green
    primary100: '#313d23',    // Subtle sage tint for active badges
    primary200: '#475933',    // Outline / selection border
    primary500: '#a3bc7d',    // Sage hover state
    primary600: '#94ad6c',    // Sara Studio sage primary action button
    primary700: '#7a9353',    // Active / pressed primary action

    // Button colors
    buttonPrimary500: '#94ad6c',
    buttonPrimary600: '#7a9353',
    buttonNeutral0: '#fbf9f2',

    // Success - GitHub Green
    success100: '#13231b',
    success200: '#1c3d2a',
    success500: '#2ea043',
    success600: '#238636',
    success700: '#7ee787',

    // Danger - GitHub Dark Crimson / Coral
    danger100: '#2c1517',
    danger200: '#491b1d',
    danger500: '#f85149',
    danger600: '#da3633',
    danger700: '#ffa198',

    // Warning - GitHub Dark Amber / Gold
    warning100: '#2e1f0c',
    warning200: '#4d3211',
    warning500: '#d29922',
    warning600: '#bb8009',
    warning700: '#f8e3a1',

    // Alternative - Soft Sage
    alternative100: '#313d23',
    alternative200: '#475933',
    alternative500: '#a3bc7d',
    alternative600: '#94ad6c',
    alternative700: '#dce8c8',

    // Secondary - Discord / GitHub Neutral Gray
    secondary100: '#161b22',
    secondary200: '#21262d',
    secondary500: '#6e7681',
    secondary600: '#484f58',
    secondary700: '#8b949e',
  },
  shadows: {
    tableShadow: '0 4px 16px 0 rgba(1, 4, 9, 0.6), 0 1px 3px 0 rgba(1, 4, 9, 0.4)',
    popupShadow: '0 12px 28px 0 rgba(1, 4, 9, 0.8), 0 2px 4px 0 rgba(1, 4, 9, 0.5)',
    filterShadow: '0 1px 3px rgba(1, 4, 9, 0.4)',
  },
};

const container = document.getElementById('strapi');

if (container) {
  renderAdmin(container, {
    plugins: {
      'content-manager': contentManager,
      'content-type-builder': contentTypeBuilder,
      upload,
    },
    customisations: {
      auth: {
        logo: '/logo.png',
      },
      menu: {
        logo: '/logo-menu.png',
      },
      config: {
        theme: {
          light: customLightTheme,
          dark: customDarkTheme,
        },
        auth: {
          logo: '/logo.png',
        },
        menu: {
          logo: '/logo-menu.png',
        },
        locales: ['en', 'fa'],
        notifications: {
          releases: false,
        },
        translations: {
          en: {
            'Settings.application.strapi-version': 'AR-CMS Engine Version',
            'Settings.application.node-version': 'Runtime Architecture',
            'Settings.application.header': 'AR-CMS Overview',
            'Settings.application.title': 'AR-CMS System Overview',
            'Settings.application.description': 'High-performance modular document headless CMS engine',
            'Settings.application.customization': 'Branding & Customization',
            'Settings.application.plan.title': 'AR-CMS Architecture',
            'Settings.application.plan.current': 'AR-CMS Unified Engine',
            'Settings.application.plan.see-all-plans': 'Documentation',
            'Settings.application.support.title': 'System Status',
            'Settings.application.support.subtitle.community': 'AR-CMS zero-restart hot-reload runtime engine is active and healthy.',
            'global.strapi': 'AR-CMS',
            'global.marketplace': '',
            'Settings.permissions': 'Administration Panel',
            'Settings.permissions.users.strapi-super-admin': 'Super Admin',
            'Settings.permissions.users.strapi-editor': 'Editor',
            'Settings.permissions.users.strapi-author': 'Author',
            'Auth.form.welcome.title': 'Welcome to AR-CMS!',
            'Auth.form.welcome.subtitle': 'Log in to your AR-CMS account',
          },
          fa: {
            'Settings.application.strapi-version': 'نسخه موتور Matin CMS',
            'Settings.application.node-version': 'معماری زمان اجرا',
            'Settings.application.header': 'نمای کلی Matin CMS',
            'Settings.application.title': 'نمای کلی سیستم Matin CMS',
            'Settings.application.description': 'موتور CMS فوق‌العاده سریع با زمان اجرای بدون ری‌استارت و معماری ماژولار داکیومنت',
            'Settings.application.customization': 'سفارشی‌سازی و برندینگ',
            'Settings.application.plan.title': 'معماری Matin CMS',
            'Settings.application.plan.current': 'موتور یکپارچه Matin CMS (Rust Core)',
            'Settings.application.plan.see-all-plans': 'مستندات سیستم',
            'Settings.application.support.title': 'وضعیت سیستم',
            'Settings.application.support.subtitle.community': 'موتور زمان اجرای بدون ری‌استارت Matin CMS فعال، سالم و با عملکرد بالا در حال کار است.',
            'global.strapi': 'Matin CMS',
            'global.marketplace': '',
            'Settings.permissions': 'پنل مدیریت و سطوح دسترسی',
            'Settings.permissions.users.strapi-super-admin': 'مدیر کل (Super Admin)',
            'Settings.permissions.users.strapi-editor': 'ویرایشگر (Editor)',
            'Settings.permissions.users.strapi-author': 'نویسنده (Author)',
            'Auth.form.welcome.title': 'به Matin CMS خوش آمدید!',
            'Auth.form.welcome.subtitle': 'برای دسترسی به پنل مدیریت وارد حساب خود شوید',
            'Auth.form.email.label': 'ایمیل کاربری',
            'Auth.form.email.placeholder': 'matin@pixelstack.io',
            'Auth.form.password.label': 'رمز عبور',
            'Auth.form.button.login': 'ورود به پنل مدیریت',
            'app.components.LeftMenu.navbrand.title': 'پنل مدیریت متین CMS',
            'app.components.LeftMenu.navbrand.workplace': 'محیط کاری توسعه',
            'content-manager.plugin.name': 'مدیریت محتوا',
            'content-type-builder.plugin.name': 'سازنده انواع محتوا',
            'upload.plugin.name': 'کتابخانه رسانه و بارگذاری',
            'i18n.plugin.name': 'بین‌المللی‌سازی و ترجمه (i18n)',
            'i18n.locales.create.title': 'افزودن زبان جدید',
            'i18n.locales.default': 'زبان پیش‌فرض سیستم',
            'i18n.locales.modal.locales.label': 'لیست زبان‌ها',
            'global.locale': 'زبان',
            'global.change-language': 'تغییر زبان',
            'global.save': 'ذخیره',
            'global.cancel': 'انصراف',
            'global.delete': 'حذف',
            'global.edit': 'ویرایش',
            'global.publish': 'انتشار',
            'global.unpublish': 'خروج از انتشار',
            'global.draft': 'پیش‌نویس',
            'global.published': 'منتشر شده',
          },
        },
      },
    },
  });
}
