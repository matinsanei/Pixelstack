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
import developerModePlugin, { DEV_MODE_KEY, isDevModeEnabled } from './plugins/developerMode';

// Always force Light Mode & clean stale cached table headers containing dynamiczone/json columns
if (typeof window !== 'undefined') {
  localStorage.setItem('STRAPI_THEME', 'light');
  document.documentElement.classList.remove('dark');
  document.documentElement.setAttribute('data-ar-dev-mode', isDevModeEnabled() ? 'true' : 'false');

  // Remove stale cached `STRAPI_LIST_VIEW_DISPLAYED_HEADERS:*` that keep `blocks`/`seo` ([object Object]) visible
  try {
    const keysToFix: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('STRAPI_LIST_VIEW_DISPLAYED_HEADERS:')) {
        const raw = localStorage.getItem(k) || '';
        if (raw.includes('"blocks"') || raw.includes('"seo"')) {
          keysToFix.push(k);
        }
      }
    }
    keysToFix.forEach((k) => localStorage.removeItem(k));
  } catch {}
}

// Sage & Cream Light Theme (#7B9268, #9CB687, #F2F098, #FBF9CA)
const customLightTheme = {
  colors: {
    // Surface backgrounds - Warm Cream & Crisp White
    neutral0: '#FFFFFF',      // Primary card, panel, modal background
    neutral100: '#FBF9CA',    // Global app page canvas
    neutral150: '#F4F3BC',    // Elevated surfaces, input hover states
    neutral200: '#C9D8BA',    // Subtle borders & dividers
    neutral300: '#9CB687',    // Secondary borders
    neutral400: '#7D8E6F',    // Placeholder text, muted icons
    neutral500: '#5C6652',    // Muted labels, secondary descriptions
    neutral600: '#46503C',    // Body text
    neutral700: '#353D2D',    // Emphasized body text
    neutral800: '#262D20',    // Headings
    neutral900: '#1D2318',    // Main headings
    neutral1000: '#11160E',   // Maximum contrast text

    // Primary - Sage Green (#7B9268 / #9CB687 / #F2F098)
    primary100: '#F6F7DF',    // Very soft cream-sage tint
    primary200: '#F2F098',    // Highlight & selection tint
    primary500: '#9CB687',    // Interactive sage hover
    primary600: '#7B9268',    // Primary action buttons
    primary700: '#637852',    // Active / pressed primary

    // Button colors
    buttonPrimary500: '#9CB687',
    buttonPrimary600: '#7B9268',
    buttonNeutral0: '#FFFFFF',

    // Success - Deep Botanical Sage
    success100: '#EFF5EA',
    success200: '#C9D8BA',
    success500: '#7B9268',
    success600: '#637852',
    success700: '#3E5030',

    // Danger - Warm Terracotta
    danger100: '#FBECE8',
    danger200: '#ECC5BC',
    danger500: '#B54E3E',
    danger600: '#973E30',
    danger700: '#6E291F',

    // Warning - Warm Ochre
    warning100: '#FDF9DF',
    warning200: '#ECE2A4',
    warning500: '#9A821E',
    warning600: '#7E6914',
    warning700: '#5C4C0B',

    // Alternative - Secondary Sage
    alternative100: '#F4F7EF',
    alternative200: '#D9E5CC',
    alternative500: '#9CB687',
    alternative600: '#7B9268',
    alternative700: '#4F6340',

    // Secondary - Neutral Olive Gray
    secondary100: '#F4F6F0',
    secondary200: '#C9D8BA',
    secondary500: '#5C6652',
    secondary600: '#46503C',
    secondary700: '#262D20',
  },
  shadows: {
    tableShadow: '0 1px 4px 0 rgba(38, 45, 32, 0.08), 0 1px 2px 0 rgba(38, 45, 32, 0.04)',
    popupShadow: '0 8px 24px 0 rgba(38, 45, 32, 0.14), 0 2px 6px 0 rgba(38, 45, 32, 0.06)',
    filterShadow: '0 1px 3px rgba(38, 45, 32, 0.08)',
  },
};

// Always map dark theme slot to the same Light Theme
const customDarkTheme = customLightTheme;

const container = document.getElementById('strapi');

if (container) {
  renderAdmin(container, {
    plugins: {
      'content-manager': contentManager,
      'content-type-builder': contentTypeBuilder,
      upload,
      'developer-mode': developerModePlugin,
    },
    customisations: {
      auth: {
        logo: '/logo.png?v=2',
      },
      menu: {
        logo: '/logo-menu.png?v=2',
      },
      config: {
        theme: {
          light: customLightTheme,
          dark: customDarkTheme,
        },
        auth: {
          logo: '/logo.png?v=2',
        },
        menu: {
          logo: '/logo-menu.png?v=2',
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

// ============================================================
// CMS Enhancements (100% English, zero emojis, native sharp UI):
// 1) Dynamic Zone blocks start collapsed once per entry load
// 2) Clean lock gate for Content-Type Builder when Developer Mode is disabled
// ============================================================
if (typeof window !== 'undefined') {
  const applyDevModeAttr = () => {
    document.documentElement.setAttribute('data-ar-dev-mode', isDevModeEnabled() ? 'true' : 'false');
  };
  applyDevModeAttr();

  // Keep light theme permanently active even if Strapi re-adds `.dark`
  const themeObserver = new MutationObserver(() => {
    if (document.documentElement.classList.contains('dark')) {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('STRAPI_THEME', 'light');
    }
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  let lastCollapsedPath = '';
  let releaseTimer: number | undefined;

  const beginDzMask = () => {
    document.documentElement.setAttribute('data-ar-dz-collapsing', 'true');
    if (releaseTimer) window.clearTimeout(releaseTimer);
    // Always release the mask promptly even if an entry has no expandable blocks.
    releaseTimer = window.setTimeout(() => {
      document.documentElement.removeAttribute('data-ar-dz-collapsing');
    }, 350);
  };

  const collapseDynamicZoneOnce = () => {
    const path = window.location.pathname;
    if (!path.includes('/content-manager/collection-types/') && !path.includes('/content-manager/single-types/')) {
      lastCollapsedPath = '';
      document.documentElement.removeAttribute('data-ar-dz-collapsing');
      return;
    }
    if (path !== lastCollapsedPath) {
      beginDzMask();
    }
    if (path === lastCollapsedPath) return;

    const expanded = Array.from(
      document.querySelectorAll<HTMLButtonElement>('button[aria-expanded="true"]')
    ).filter((btn) => {
      const inMain = btn.closest('main, [role="main"]') !== null;
      const isMenu = btn.getAttribute('aria-haspopup') === 'menu' || btn.getAttribute('aria-haspopup') === 'listbox';
      return inMain && !isMenu;
    });

    if (expanded.length > 0) {
      lastCollapsedPath = path;
      expanded.forEach((btn) => {
        try { btn.click(); } catch {}
      });
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          document.documentElement.removeAttribute('data-ar-dz-collapsing');
        });
      });
    }
  };

  // Bust RTK Query & browser cache on EVERY click / window.open for Preview URLs
  const stampPreviewUrl = (raw: string): string => {
    try {
      const u = new URL(raw, window.location.origin);
      if (u.searchParams.get('preview') === 'true' && u.searchParams.get('status') === 'draft') {
        u.searchParams.set('v', String(Date.now()));
        return u.toString();
      }
    } catch {}
    return raw;
  };

  document.addEventListener(
    'click',
    (e) => {
      const target = e.target as HTMLElement | null;
      const link = target?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (link && link.href.includes('preview=true') && link.href.includes('status=draft')) {
        link.href = stampPreviewUrl(link.href);
      }
    },
    true,
  );

  const origOpen = window.open.bind(window);
  window.open = function (url?: string | URL, target?: string, features?: string) {
    if (typeof url === 'string' && url.includes('preview=true') && url.includes('status=draft')) {
      return origOpen(stampPreviewUrl(url), target, features);
    }
    return origOpen(url, target, features);
  };

  const renderDevModeLock = () => {
    const onCtb = window.location.pathname.includes('/content-type-builder');
    const existingLock = document.getElementById('ar-cms-ctb-lock');
    if (onCtb && !isDevModeEnabled()) {
      if (!existingLock) {
        const lock = document.createElement('div');
        lock.id = 'ar-cms-ctb-lock';
        lock.style.cssText = [
          'position: fixed',
          'inset: 0',
          'z-index: 998',
          'background: #FBF9CA',
          'display: flex',
          'align-items: center',
          'justify-content: center',
          'padding: 24px',
          "font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
        ].join(';');
        lock.innerHTML =
          '<div style="max-width:440px;width:100%;background:#FFFFFF;border:1px solid #C9D8BA;border-radius:4px;padding:32px;text-align:center;box-shadow:0 1px 4px rgba(38,45,32,0.08);color:#262D20;">' +
            '<div style="width:40px;height:40px;margin:0 auto 16px;border-radius:4px;border:1px solid #C9D8BA;background:#F2F098;color:#7B9268;display:flex;align-items:center;justify-content:center;">' +
              '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">' +
                '<rect x="4" y="11" width="16" height="10" />' +
                '<path d="M8 11V7a4 4 0 0 1 8 0v4" />' +
              '</svg>' +
            '</div>' +
            '<h2 style="margin:0 0 8px;font-size:18px;font-weight:700;color:#262D20;">Content-Type Builder is locked</h2>' +
            '<p style="margin:0 0 20px;font-size:13px;color:#5C6652;line-height:1.5;">Enable Developer Mode in Settings to modify content types and component schemas.</p>' +
            '<a href="/settings/developer-mode" style="display:inline-block;padding:8px 16px;border-radius:4px;background:#7B9268;border:1px solid #637852;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:600;">Open Developer Mode settings</a>' +
          '</div>';
        document.body.appendChild(lock);
      }
    } else if (existingLock) {
      existingLock.remove();
    }
  };

  const mo = new MutationObserver(() => {
    renderDevModeLock();
    collapseDynamicZoneOnce();
  });
  mo.observe(document.body, { childList: true, subtree: true });
  window.addEventListener('popstate', () => {
    lastCollapsedPath = '';
    renderDevModeLock();
  });
  window.addEventListener('ar-cms-dev-mode-change', renderDevModeLock);
  window.addEventListener('storage', (e) => {
    if (e.key === DEV_MODE_KEY) {
      applyDevModeAttr();
      renderDevModeLock();
    }
  });
  window.setTimeout(renderDevModeLock, 250);
}
