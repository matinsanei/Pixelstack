import "../globals.css";
import type { Viewport } from "next";
import { Toaster } from "sonner";
import { AuthProvider } from "@/core/providers/AuthContext";
import { CartProvider } from "@/core/providers/CartContext";
import ErrorBoundary from "@/shared/system/ErrorBoundary";
import { CacheBuster } from "@/shared/system/CacheBuster";
import { PerformanceMonitor } from "@/shared/system/PerformanceMonitor";
import SplashScreen from "@/shared/system/SplashScreen";
import { inter, arad } from "../fonts";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { getServerSession } from "@/lib/auth";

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
  const baseUrl = process.env.NEXT_PUBLIC_WEBSITE_URL || process.env.NEXT_PUBLIC_API_URL?.replace('/api', '') || 'https://pixelstack.cloud';

  return {
    title: "PixelStack Store",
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

  return (
    <html
      lang={locale}
      dir={direction}
      className={`${inter.variable} ${arad.variable} ${theme === "light" ? "" : "dark"}`}
      suppressHydrationWarning
    >
      <link rel="preconnect" href={process.env.NEXT_PUBLIC_MEDIA_URL || 'https://media.pixelstack.cloud'} />
      <link rel="preconnect" href={process.env.NEXT_PUBLIC_API_URL || 'https://api.pixelstack.cloud'} />
      <link rel="dns-prefetch" href={process.env.NEXT_PUBLIC_STRAPI_API_URL || 'https://cms.pixelstack.cloud'} />
      <body className="font-body bg-background text-text-primary">
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                function setTheme(theme) {
                  if (theme === 'dark') {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                }
                var savedTheme = localStorage.getItem('theme');
                setTheme(savedTheme || 'light');
              })();
            `,
          }}
        />
        <CacheBuster />
        <CacheBuster />
        <SplashScreen />
        <ErrorBoundary>
          <NextIntlClientProvider messages={messages}>
            <AuthProvider initialSession={initialSession}>
              <CartProvider>
                <Toaster position={direction === "rtl" ? "bottom-left" : "bottom-right"} richColors duration={3000} />
                {children}
                <PerformanceMonitor />
              </CartProvider>
            </AuthProvider>
          </NextIntlClientProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
