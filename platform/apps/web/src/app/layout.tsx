import "./globals.css";
import type { Viewport } from "next";
import { Toaster } from "sonner";
import { AuthProvider } from "@/core/providers/AuthContext";
import { CartProvider } from "@/core/providers/CartContext";
import ErrorBoundary from "@/shared/system/ErrorBoundary";
import { CacheBuster } from "@/shared/system/CacheBuster";
import ConsoleArtInit from "@/shared/system/ConsoleArtInit";

/**
 * ===============================================
 *   PixelStack Store — Enterprise E‑Commerce Core
 *   Developed & maintained by PixelStack
 * ===============================================
 */

export const metadata = {
  title: "PixelStack Store",
  description: "Wholesale and retail of plastic products",
  // Viewport is defined separately below
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  /**
   * ---------------------------------------------------------------
   * Enterprise Notes:
   * - Server-side session fetching is removed to improve performance.
   * - Protected routes implement `requireAuthentication()` individually.
   * - Static defaults for language, theme, and reading direction.
   * ---------------------------------------------------------------
   */

  const language = "fa";
  const theme = "light";
  const direction = "rtl";

  return (
    <html
      lang={language}
      dir={direction}
      className={theme === "light" ? "" : "dark"}
      suppressHydrationWarning
    >
      <body className="bg-background text-text-primary transition-colors duration-300">
        {/* 
          This inline script prevents theme flicker 
          during hydration by applying the saved theme 
          before React rendering occurs.
        */}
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
        <ConsoleArtInit />
        <ErrorBoundary>
          {/* AuthProvider supports both static and dynamic pages */}
          <AuthProvider>
            <CartProvider>
              <Toaster position="bottom-right" richColors duration={3000} />
              {children}
              {/* <PerformanceDashboard /> */}
            </CartProvider>
          </AuthProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}