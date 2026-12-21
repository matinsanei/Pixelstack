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

// Always force Sara Studio Light Mode
if (typeof window !== 'undefined') {
  localStorage.setItem('STRAPI_THEME', 'light');
  document.documentElement.classList.remove('dark');
  const devMode = localStorage.getItem('AR_CMS_DEV_MODE') === 'true';
  document.documentElement.setAttribute('data-ar-dev-mode', devMode ? 'true' : 'false');
}

// Sara Studio Warm Light Theme (#CB7087, #EDBECA, #FFD6DC, #FFF1E4)
const customLightTheme = {
  colors: {
    // Surface backgrounds - Warm Cream & Crisp White
    neutral0: '#FFFFFF',      // Primary card, panel, modal background
    neutral100: '#FFF1E4',    // Global app page canvas (warm cream)
    neutral150: '#FFE8DC',    // Elevated surfaces, input hover states
    neutral200: '#EDBECA',    // Subtle rose borders & dividers
    neutral300: '#E3A7B6',    // Secondary borders
    neutral400: '#B08F99',    // Placeholder text, muted icons
    neutral500: '#8C6B76',    // Muted labels, secondary descriptions
    neutral600: '#654953',    // Body text
    neutral700: '#4F3640',    // Emphasized body text
    neutral800: '#3B2830',    // Headings
    neutral900: '#2E1E25',    // Main headings
    neutral1000: '#1C1116',   // Maximum contrast text

    // Primary - Sara Studio Rose (#CB7087 / #EDBECA / #FFD6DC)
    primary100: '#FFF1F3',    // Very soft blush badge background
    primary200: '#FFD6DC',    // Blush highlight & selection tint
    primary500: '#D88398',    // Interactive rose hover
    primary600: '#CB7087',    // Primary rose action buttons
    primary700: '#AD556C',    // Active / pressed rose

    // Button colors
    buttonPrimary500: '#D88398',
    buttonPrimary600: '#CB7087',
    buttonNeutral0: '#FFFFFF',

    // Success - Soft Botanical Sage
    success100: '#ECFDF3',
    success200: '#BCEAD0',
    success500: '#2E9E63',
    success600: '#23824F',
    success700: '#1A623B',

    // Danger - Warm Berry Red
    danger100: '#FFF0F1',
    danger200: '#FFD1D6',
    danger500: '#D14358',
    danger600: '#B52F43',
    danger700: '#821D2D',

    // Warning - Warm Honey
    warning100: '#FFF8EB',
    warning200: '#F8DFAC',
    warning500: '#C48A1A',
    warning600: '#A36F0F',
    warning700: '#785008',

    // Alternative - Blush Rose
    alternative100: '#FFF1F3',
    alternative200: '#FFD6DC',
    alternative500: '#CB7087',
    alternative600: '#B55B72',
    alternative700: '#8E3F55',

    // Secondary - Soft Warm Rose Gray
    secondary100: '#FFF5EC',
    secondary200: '#EDBECA',
    secondary500: '#8C6B76',
    secondary600: '#654953',
    secondary700: '#3B2830',
  },
  shadows: {
    tableShadow: '0 2px 10px 0 rgba(203, 112, 135, 0.08), 0 1px 2px 0 rgba(59, 40, 48, 0.05)',
    popupShadow: '0 10px 28px 0 rgba(203, 112, 135, 0.16), 0 2px 6px 0 rgba(59, 40, 48, 0.06)',
    filterShadow: '0 1px 4px rgba(203, 112, 135, 0.10)',
  },
};

// Always map dark theme slot to the same Sara Studio Light Theme so the app never turns dark
const customDarkTheme = customLightTheme;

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
// Sara Studio CMS Enhancements:
// 1) Dynamic Zone blocks start collapsed once per entry load
// 2) Simple Developer Mode lock toggle in Settings (no password)
// ============================================================
if (typeof window !== 'undefined') {
  const DEV_KEY = 'AR_CMS_DEV_MODE';
  const isDevMode = () => localStorage.getItem(DEV_KEY) === 'true';
  const applyDevModeAttr = () => {
    document.documentElement.setAttribute('data-ar-dev-mode', isDevMode() ? 'true' : 'false');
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
  let collapseScheduled = false;

  const collapseDynamicZoneOnce = () => {
    const path = window.location.pathname;
    if (!path.includes('/content-manager/')) {
      lastCollapsedPath = '';
      return;
    }
    if (path === lastCollapsedPath) return;

    const expanded = Array.from(
      document.querySelectorAll<HTMLButtonElement>('button[aria-expanded="true"]')
    ).filter((btn) => {
      // Only collapse Dynamic Zone / component accordion triggers inside main content
      const inMain = btn.closest('main, [role="main"]') !== null;
      const isMenu = btn.getAttribute('aria-haspopup') === 'menu' || btn.getAttribute('aria-haspopup') === 'listbox';
      return inMain && !isMenu;
    });

    if (expanded.length > 0) {
      lastCollapsedPath = path;
      expanded.forEach((btn) => {
        try { btn.click(); } catch {}
      });
    }
  };

  const renderDevModeUi = () => {
    const path = window.location.pathname;
    const onSettings = path.startsWith('/settings');
    const onCtb = path.includes('/content-type-builder');

    // Developer Mode toggle card inside Settings
    const existingCard = document.getElementById('ar-cms-dev-mode-card');
    if (onSettings) {
      const enabled = isDevMode();
      if (!existingCard) {
        const card = document.createElement('div');
        card.id = 'ar-cms-dev-mode-card';
        card.style.cssText = [
          'position: fixed',
          'bottom: 20px',
          'right: 20px',
          'z-index: 999',
          'display: flex',
          'align-items: center',
          'gap: 12px',
          'padding: 12px 16px',
          'border-radius: 14px',
          'background: #FFFFFF',
          'border: 1px solid #EDBECA',
          'box-shadow: 0 8px 24px rgba(203, 112, 135, 0.18)',
          'color: #3B2830',
          'font-family: system-ui, -apple-system, sans-serif',
          'font-size: 13px',
        ].join(';');

        const info = document.createElement('div');
        info.innerHTML =
          '<div style="font-weight:600;line-height:1.2;">Developer Mode</div>' +
          '<div style="font-size:11px;color:#8C6B76;">قفل / باز کردن Content-Type Builder</div>';

        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.setAttribute('aria-label', 'Toggle Developer Mode');
        toggle.style.cssText = [
          'width: 44px',
          'height: 24px',
          'border-radius: 999px',
          'border: 1px solid #EDBECA',
          'padding: 2px',
          'cursor: pointer',
          'display: flex',
          'align-items: center',
          'transition: background-color 0.2s ease',
        ].join(';');

        const knob = document.createElement('span');
        knob.style.cssText = [
          'width: 18px',
          'height: 18px',
          'border-radius: 999px',
          'background: #FFFFFF',
          'box-shadow: 0 1px 3px rgba(59,40,48,0.2)',
          'transition: transform 0.2s cubic-bezier(0.22,1,0.36,1)',
        ].join(';');
        toggle.appendChild(knob);

        const sync = (on: boolean) => {
          toggle.style.backgroundColor = on ? '#CB7087' : '#FFD6DC';
          knob.style.transform = on ? 'translateX(20px)' : 'translateX(0)';
        };
        sync(enabled);

        toggle.onclick = () => {
          const next = !isDevMode();
          localStorage.setItem(DEV_KEY, next ? 'true' : 'false');
          applyDevModeAttr();
          sync(next);
          renderDevModeUi();
        };

        card.appendChild(info);
        card.appendChild(toggle);
        document.body.appendChild(card);
      }
    } else if (existingCard) {
      existingCard.remove();
    }

    // Friendly lock screen if someone visits Content-Type Builder while locked
    const existingLock = document.getElementById('ar-cms-ctb-lock');
    if (onCtb && !isDevMode()) {
      if (!existingLock) {
        const lock = document.createElement('div');
        lock.id = 'ar-cms-ctb-lock';
        lock.style.cssText = [
          'position: fixed',
          'inset: 0',
          'z-index: 998',
          'background: rgba(255, 241, 228, 0.96)',
          'display: flex',
          'align-items: center',
          'justify-content: center',
          'padding: 24px',
        ].join(';');
        lock.innerHTML =
          '<div style="max-width:420px;width:100%;background:#FFFFFF;border:1px solid #EDBECA;border-radius:16px;padding:28px;text-align:center;box-shadow:0 12px 32px rgba(203,112,135,0.16);color:#3B2830;">' +
            '<div style="width:48px;height:48px;margin:0 auto 14px;border-radius:12px;background:#FFD6DC;color:#CB7087;display:flex;align-items:center;justify-content:center;font-size:22px;">🔒</div>' +
            '<h2 style="margin:0 0 8px;font-size:18px;font-weight:700;">Content-Type Builder قفل است</h2>' +
            '<p style="margin:0 0 20px;font-size:13px;color:#8C6B76;line-height:1.6;">برای جلوگیری از تغییر ناخواسته ساختار صفحات، این بخش در حالت عادی قفل است. از بخش <b>Settings</b> گزینه <b>Developer Mode</b> را روشن کنید.</p>' +
            '<a href="/settings" style="display:inline-block;padding:10px 20px;border-radius:10px;background:#CB7087;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:600;">رفتن به تنظیمات</a>' +
          '</div>';
        document.body.appendChild(lock);
      }
    } else if (existingLock) {
      existingLock.remove();
    }
  };

  const mo = new MutationObserver(() => {
    renderDevModeUi();
    if (!collapseScheduled) {
      collapseScheduled = true;
      window.setTimeout(() => {
        collapseScheduled = false;
        collapseDynamicZoneOnce();
      }, 260);
    }
  });
  mo.observe(document.body, { childList: true, subtree: true });
  window.addEventListener('popstate', () => {
    lastCollapsedPath = '';
    renderDevModeUi();
  });
  window.setTimeout(renderDevModeUi, 300);
}
