// مسیر صحیح: src/app/layout.tsx

import "./globals.css";
import type { Viewport } from 'next';
import { Toaster } from "sonner";
import { ApolloWrapper } from "@/lib/apollo-wrapper";
import { AuthProvider } from "@/contexts/AuthContext";
import { CartProvider } from "@/contexts/CartContext";
import ErrorBoundary from "@/components/ErrorBoundary";
import { CacheBuster } from "@/components/CacheBuster";

// ✅ Removed force-dynamic for better performance
// Session preferences are fetched with proper caching strategy

export const metadata = {
  title: "IgniteStack Store",
  description: "فروش عمده و خرده محصولات پلاستیکی",
  // Viewport settings are now exported separately — see `export const viewport` below.
}; 

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // ✅ Enterprise Solution: Remove server-side session fetch from root layout
  // This prevents all pages from becoming dynamic due to cookies() call
  // Protected routes use requireAuthentication() in their page.tsx instead
  
  // Static defaults for theme and language
  const language = 'fa';
  const theme = 'light';
  const direction = 'rtl';

  return (
    <html lang={language} dir={direction} className={theme === 'light' ? '' : 'dark'} suppressHydrationWarning>
      <body className="bg-background text-text-primary transition-colors duration-300">
        {/* این اسکریپت برای جلوگیری از "چشمک زدن تم" حیاتی است */}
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
                if (savedTheme) {
                  setTheme(savedTheme);
                } else {
                  setTheme('light');
                }
              })();
            `,
          }}
        />
        <CacheBuster />
        <ErrorBoundary>
          <ApolloWrapper>
            {/* ✅ AuthProvider now works with optional session for static pages */}
            <AuthProvider>
              <CartProvider>
                <Toaster position="bottom-right" richColors duration={3000} />
                {children}
                {/* <PerformanceDashboard /> */}
              </CartProvider>
            </AuthProvider>
          </ApolloWrapper>
        </ErrorBoundary>
      </body>
    </html>
  );
}