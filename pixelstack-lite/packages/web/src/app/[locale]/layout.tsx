import '../globals.css';
import type { Viewport } from 'next';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/core/providers/AuthContext';
import { CartProvider } from '@/core/providers/CartContext';
import ErrorBoundary from '@/shared/system/ErrorBoundary';
import { CacheBuster } from '@/shared/system/CacheBuster';
import { PromoPopup } from '@/shared/system/PromoPopup';
import { PerformanceMonitor } from '@/shared/system/PerformanceMonitor';
import { arad, estedad } from '../fonts';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { routing } from '@/i18n/routing';

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const isFa = locale === 'fa';

  return {
    title: isFa ? 'قائم پلاست | فروش عمده محصولات پلاستیکی' : 'Ghaem Plast | Wholesale Plastic Products',
    description: isFa
      ? 'فروش عمده و خرده فروشی محصولات پلاستیکی با کیفیت بالا'
      : 'Wholesale and retail of high-quality plastic products',
    // FIX: meta description was missing — Lighthouse flagged this as SEO issue
    openGraph: {
      title: isFa ? 'قائم پلاست' : 'Ghaem Plast',
      description: isFa ? 'محصولات پلاستیکی با کیفیت' : 'Quality plastic products',
    },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Prevent double-tap zoom on mobile — improves INP/responsiveness
  maximumScale: 5,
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
  const session = await import('@/lib/auth').then((m) => m.getServerSession());

  const initialSession = session
    ? { user: session.user, accessToken: session.accessToken }
    : null;

  const direction = locale === 'fa' ? 'rtl' : 'ltr';

  return (
    <html
      lang={locale}
      dir={direction}
      // FIX: InterVariable removed — only arad + estedad variables used
      className={`${arad.variable} ${estedad.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/*
         * FIX: preconnect only to origins that are ACTUALLY used.
         * Previously: api.ghaemplast.com had an "unused preconnect" warning in
         * Lighthouse because requests come from api.pixelstack.cloud instead.
         *
         * media.ghaemplast.com ← images from Strapi via CDN (used)
         * api.pixelstack.cloud ← the actual API origin (used)
         */}
        <link rel="preconnect" href="https://media.ghaemplast.com" />
        <link rel="dns-prefetch" href="https://api.pixelstack.cloud" />
        <link rel="dns-prefetch" href="https://media.pixelstack.cloud" />
      </head>
      <body className="font-body bg-background text-text-primary">
        {/*
         * Inline theme script — runs before any React hydration to avoid
         * flash of wrong theme. Kept minimal to reduce TBT.
         */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var t=localStorage.getItem('theme');if(t==='dark')document.documentElement.classList.add('dark');})();`,
          }}
        />
        <CacheBuster />
        <PromoPopup />
        <ErrorBoundary>
          <NextIntlClientProvider messages={messages}>
            <AuthProvider initialSession={initialSession}>
              <CartProvider>
                <Toaster position="bottom-right" richColors duration={3000} />
                {children}
                {/* PerformanceMonitor renders null in production */}
                <PerformanceMonitor />
              </CartProvider>
            </AuthProvider>
          </NextIntlClientProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
