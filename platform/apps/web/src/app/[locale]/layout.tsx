import "../globals.css";
import "lenis/dist/lenis.css";
import type { CSSProperties } from "react";
import type { Viewport } from "next";
import Script from "next/script";
import { Toaster } from "sonner";
import SmoothScrollProvider from "@/shared/providers/SmoothScrollProvider";
import { AuthProvider } from "@/core/providers/AuthContext";
import { UsernameGate } from "@/features/auth/guards/UsernameGate";
import { CartProvider } from "@/core/providers/CartContext";
import { CatalogCartProvider } from "@/features/catalog/CatalogCartContext";
import { QueryProvider } from "@/core/providers/QueryProvider";
import { ShopProvider } from "@/core/providers/ShopContext";
import { getShopProfile } from "@/lib/shop";
import ErrorBoundary from "@/shared/system/ErrorBoundary";
import { CacheBuster } from "@/shared/system/CacheBuster";
import { PerformanceMonitor } from "@/shared/system/PerformanceMonitor";
import SplashScreen from "@/shared/system/SplashScreen";
import { inter, arad, vazirmatn, shabnam, ganjnameh, jetbrainsMono } from "../fonts";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { getServerSession } from "@/lib/auth";
import { WEBSITE_URL, MEDIA_URL, PUBLIC_API_URL, STRAPI_API_URL } from "@/config/domains";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const isFa = locale === "fa";
  const baseUrl = WEBSITE_URL;
  const shop = await getShopProfile().catch(() => null);
  const brand = shop?.brand || {};
  const siteName = brand.seoTitle || brand.name || (isFa ? "فروشگاه اینترنتی" : "Online store");
  const siteDescription =
    brand.seoDescription ||
    (isFa
      ? "فروشگاه اینترنتی برای خرید آنلاین ساده و امن"
      : "Online store for simple and secure online shopping");

  return {
    title: siteName,
    description: siteDescription,
    alternates: {
      canonical: `${baseUrl}/${locale}`,
      languages: {
        en: `${baseUrl}/en`,
        fa: `${baseUrl}/fa`,
      },
    },
    ...(brand.trustBadge ? { other: { enamad: brand.trustBadge } } : {}),
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Mobile keyboard: resize the layout viewport (not just the visual one)
  // so the chat composer rides above the keyboard instead of scrolling
  // underneath it. Pairs with the --vv-h hook on the messages page.
  interactiveWidget: "resizes-content",
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const messages = await getMessages();

  // Read session cookie → validate token → pass user to AuthProvider on SSR.
  // getServerSession has its own in-memory cache (60s TTL) so this won't
  // fire an API call on every render under ISR.
  const serverSession = await getServerSession();
  const initialSession = serverSession
    ? { user: serverSession.user, accessToken: serverSession.accessToken }
    : null;

  const direction = locale === "fa" ? "rtl" : "ltr";
  // Social surfaces are HARD DARK (hub contract — Vercel-dry, no gradients):
  // <html> always carries `dark`. Shops opt into light via the persisted
  // user choice (ThemeSwitcher) or a per-shop theme flag when the API
  // provides one. Never light by default.

  // Fleet: shop profile for catalog/commerce UI + branding (middleware-set
  // headers; falls back to full-commerce legacy when absent).
  const shopProfile = await getShopProfile().catch(() => null);

  // Per-shop theme tokens as CSS vars (identical rendering when absent).
  // Radius tokens map to px so components stay on static Tailwind classes.
  const RADIUS_TO_PX: Record<string, string> = { sm: "6px", md: "12px", lg: "16px", xl: "24px" };
  const shopStyle: CSSProperties | undefined = (() => {
    const brand = shopProfile?.brand;
    if (!brand) return undefined;
    const style: Record<string, string> = {};
    if (brand.primaryColor) style["--shop-primary"] = brand.primaryColor;
    if (brand.secondaryColor) style["--shop-secondary"] = brand.secondaryColor;
    const radius = brand.radius ? RADIUS_TO_PX[brand.radius] : undefined;
    if (radius) style["--shop-radius"] = radius;
    return Object.keys(style).length ? (style as CSSProperties) : undefined;
  })();

  return (
    <html
      lang={locale}
      dir={direction}
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${arad.variable} ${vazirmatn.variable} ${shabnam.variable} ${ganjnameh.variable} ${jetbrainsMono.variable} dark`}
      suppressHydrationWarning
    >
      <link rel="preconnect" href={MEDIA_URL || ''} />
      <link rel="preconnect" href={PUBLIC_API_URL || ''} />
      <link rel="dns-prefetch" href={STRAPI_API_URL || ''} />
      <body
        className={`${locale === "fa" ? "font-body" : "font-inter"} bg-background text-text-primary`}
        // Fleet: per-shop theme tokens for themed components (single-shop
        // deployments omit them — identical rendering to before).
        style={shopStyle}
      >
        <Script id="theme-init" strategy="beforeInteractive">
          {`
              (function() {
                function applyTheme() {
                  // Hard-dark default: only an explicit 'light' choice
                  // leaves light mode on (social contract).
                  var saved = null;
                  try { saved = localStorage.getItem('theme'); } catch (e) {}
                  if (saved === 'light') {
                    document.documentElement.classList.remove('dark');
                  } else {
                    document.documentElement.classList.add('dark');
                  }
                }
                applyTheme();

                // React owns the <html> className (server-rendered WITH the
                // 'dark' class now). Any root re-render can rewrite it and
                // silently drop the theme. Guard against that so dark mode
                // can never be lost to a re-render.
                try {
                  new MutationObserver(function () {
                    var saved = null;
                    try { saved = localStorage.getItem('theme'); } catch (e) {}
                    var hasDark = document.documentElement.classList.contains('dark');
                    if (saved !== 'light' && !hasDark) document.documentElement.classList.add('dark');
                    if (saved === 'light' && hasDark) document.documentElement.classList.remove('dark');
                  }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
                } catch (e) {}
              })();
            `}
        </Script>
        {/* Global image safety net. If the server-side optimizer (/_next/image)
            fails for ANY reason (upstream timeout, unsupported format, config
            rejection, SSRF block), swap the <img> back to its ORIGINAL media URL
            or gracefully fall back to /error.svg. Capture phase is required (img
            errors don't bubble). Prevents infinite error loops via dataset guards. */}
        <Script id="image-fallback-net" strategy="afterInteractive">
          {`
              (function () {
                try {
                  document.addEventListener('error', function (e) {
                    var el = e.target;
                    if (!el || el.tagName !== 'IMG') return;
                    if (el.dataset.fallbackApplied) return;
                    var src = el.src || '';
                    if (src.indexOf('/error.svg') !== -1) return;

                    if (src.indexOf('/_next/image?') !== -1 && !el.dataset.triedOriginal) {
                      var m = src.match(/[?&]url=([^&]+)/);
                      if (m && m[1]) {
                        var original;
                        try { original = decodeURIComponent(m[1]); } catch (_) {}
                        if (original && original.indexOf('http') === 0) {
                          el.dataset.triedOriginal = '1';
                          el.src = original;
                          return;
                        }
                      }
                    }
                    el.dataset.fallbackApplied = 'true';
                    el.src = '/error.svg';
                  }, true);
                } catch (e) {}
              })();
            `}
        </Script>
        <CacheBuster />
        <ErrorBoundary>
          <NextIntlClientProvider messages={messages}>
            <SplashScreen />
            <ShopProvider profile={shopProfile}>
            <AuthProvider initialSession={initialSession}>
              <QueryProvider>
              <CartProvider>
                <CatalogCartProvider>
                <Toaster
                  position={direction === "rtl" ? "bottom-left" : "bottom-right"}
                  duration={3000}
                  toastOptions={{
                    style: {
                      background: "#09090b",
                      color: "#fafafa",
                      border: "1px solid #27272a",
                      borderRadius: "12px",
                      fontSize: "13px",
                      fontWeight: 600,
                    },
                  }}
                />
                <SmoothScrollProvider>
                  <UsernameGate>{children}</UsernameGate>
                </SmoothScrollProvider>
                {/* Dev/diagnostic Web-Vitals + resource panel — only when explicitly
                    enabled (NEXT_PUBLIC_ENABLE_PERF_MONITOR=true). Never ships to
                    production by default: its PerformanceObserver + floating panel
                    added JS, effects and main-thread work to every page. */}
                {process.env.NEXT_PUBLIC_ENABLE_PERF_MONITOR === "true" && (
                  <PerformanceMonitor />
                )}
                </CatalogCartProvider>
              </CartProvider>
              </QueryProvider>
            </AuthProvider>
            </ShopProvider>
          </NextIntlClientProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
