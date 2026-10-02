import "../globals.css";
import "swiper/css";
import type { CSSProperties } from "react";
import type { Viewport } from "next";
import { Toaster } from "sonner";
import { AuthProvider } from "@/core/providers/AuthContext";
import { CartProvider } from "@/core/providers/CartContext";
import { CatalogCartProvider } from "@/features/catalog/CatalogCartContext";
import { ShopProvider } from "@/core/providers/ShopContext";
import { getShopProfile } from "@/lib/shop";
import ErrorBoundary from "@/shared/system/ErrorBoundary";
import { CacheBuster } from "@/shared/system/CacheBuster";
import { PerformanceMonitor } from "@/shared/system/PerformanceMonitor";
import SplashScreen from "@/shared/system/SplashScreen";
import { inter, arad, vazirmatn, shabnam, ganjnameh } from "../fonts";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { getServerSession } from "@/lib/auth";
import { WEBSITE_URL, MEDIA_URL, PUBLIC_API_URL, STRAPI_API_URL } from "@/config/domains";
import { branding } from "@/config/branding";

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

  return {
    title: isFa ? branding.companyNameFa : branding.companyName,
    description: isFa
      ? "فروش عمده و خرده فروشی محصولات پلاستیکی"
      : "Wholesale and retail of plastic products",
    alternates: {
      canonical: `${baseUrl}/${locale}`,
      languages: {
        en: `${baseUrl}/en`,
        fa: `${baseUrl}/fa`,
      },
    },
    other: {
      enamad: "48285212",
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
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
  const theme = "light";

  // Fleet: shop profile for catalog/commerce UI + branding (middleware-set
  // headers; falls back to full-commerce legacy when absent).
  const shopProfile = await getShopProfile().catch(() => null);

  return (
    <html
      lang={locale}
      dir={direction}
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${arad.variable} ${vazirmatn.variable} ${shabnam.variable} ${ganjnameh.variable} ${
        theme === "light" ? "" : "dark"
      }`}
      suppressHydrationWarning
    >
      <link rel="preconnect" href={MEDIA_URL || ''} />
      <link rel="preconnect" href={PUBLIC_API_URL || ''} />
      <link rel="dns-prefetch" href={STRAPI_API_URL || ''} />
      <body
        className="font-body bg-background text-text-primary"
        // Fleet: per-shop primary color for themed components (single-shop
        // deployments omit it — identical rendering to before).
        style={
          shopProfile?.brand?.primaryColor
            ? ({ '--shop-primary': shopProfile.brand.primaryColor } as CSSProperties)
            : undefined
        }
      >
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                function applyTheme() {
                  var saved = localStorage.getItem('theme');
                  if (saved === 'dark') {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                }
                applyTheme();

                // React owns the <html> className (server-rendered without the
                // imperatively-applied \`dark\` class). Any root re-render can
                // rewrite it and silently drop the theme. Guard against that so
                // dark mode can never be lost to a re-render.
                try {
                  new MutationObserver(function () {
                    var saved = localStorage.getItem('theme');
                    var hasDark = document.documentElement.classList.contains('dark');
                    if (saved === 'dark' && !hasDark) document.documentElement.classList.add('dark');
                    if (saved !== 'dark' && hasDark) document.documentElement.classList.remove('dark');
                  }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
                } catch (e) {}
              })();
            `,
          }}
        />
        {/* Global image safety net. If the server-side optimizer (/_next/image)
            fails for ANY reason (upstream timeout, unsupported format, config
            rejection, SSRF block), swap the <img> back to its ORIGINAL media URL
            so the image still loads — exactly the pre-optimizer behavior that
            always worked. Pure fallback: on the happy path this never runs, so
            LCP stays on the fast optimizer path. Capture phase is required (img
            errors don't bubble) and stopPropagation stops React's onError
            (SmartImage/ProductCard placeholders) from overwriting the direct URL.
            Guarded: only rewrites absolute-http srcs that carry a /_next/image?url=,
            so a failing media URL can never loop back into the optimizer. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                try {
                  document.addEventListener('error', function (e) {
                    var el = e.target;
                    if (!el || el.tagName !== 'IMG') return;
                    var src = el.src;
                    if (!src || src.indexOf('/_next/image?') === -1) return;
                    var m = src.match(/[?&]url=([^&]+)/);
                    if (!m || !m[1]) return;
                    var original;
                    try { original = decodeURIComponent(m[1]); } catch (_) { return; }
                    if (!original || original.indexOf('http') !== 0) return;
                    e.stopPropagation();
                    el.src = original;
                  }, true);
                } catch (e) {}
              })();
            `,
          }}
        />
        <CacheBuster />
        <ErrorBoundary>
          <NextIntlClientProvider messages={messages}>
            <SplashScreen />
            <ShopProvider profile={shopProfile}>
            <AuthProvider initialSession={initialSession}>
              <CartProvider>
                <CatalogCartProvider>
                <Toaster position={direction === "rtl" ? "bottom-left" : "bottom-right"} richColors duration={3000} />
                {children}
                {/* Dev/diagnostic Web-Vitals + resource panel — only when explicitly
                    enabled (NEXT_PUBLIC_ENABLE_PERF_MONITOR=true). Never ships to
                    production by default: its PerformanceObserver + floating panel
                    added JS, effects and main-thread work to every page. */}
                {process.env.NEXT_PUBLIC_ENABLE_PERF_MONITOR === "true" && (
                  <PerformanceMonitor />
                )}
                </CatalogCartProvider>
              </CartProvider>
            </AuthProvider>
            </ShopProvider>
          </NextIntlClientProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
