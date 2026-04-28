import "./globals.css";
import type { Viewport } from "next";
import { Toaster } from "sonner";
import { AuthProvider } from "@/core/providers/AuthContext";
import { CartProvider } from "@/core/providers/CartContext";
import ErrorBoundary from "@/shared/system/ErrorBoundary";
import { CacheBuster } from "@/shared/system/CacheBuster";
import ConsoleArtInit from "@/shared/system/ConsoleArtInit";
import { inter, estedad } from "./fonts";

// ✅ Server-side session retrieval
import { getServerSession } from "@/lib/auth";

/**
 * ===============================================
 *   PixelStack Store — Enterprise E‑Commerce Core
 *   Developed & maintained by PixelStack
 * ===============================================
 */

export const metadata = {
  title: "PixelStack Store",
  description: "Wholesale and retail of plastic products",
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
   * - Server-side session fetching is re‑enabled to keep
   *   client‑side state in sync after refreshes.
   * - Protected routes still use `requireAuthentication()` internally.
   * - Static defaults for language, theme, and reading direction.
   * ---------------------------------------------------------------
   */

  const language = "fa";
  const theme = "light";
  const direction = "rtl";

  // ✅ Retrieve the current session from the server (reads cookies)
  const session = await getServerSession();

  // ✅ Convert to the shape expected by AuthProvider
  const initialSession = session
    ? {
        user: session.user,
        accessToken: session.accessToken,
      }
    : null;

  return (
    <html
      lang={language}
      dir={direction}
      className={`${inter.variable} ${estedad.variable} ${theme === "light" ? "" : "dark"}`}
      suppressHydrationWarning
    >
      <body className="font-body bg-background text-text-primary transition-colors duration-300">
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
                setTheme(savedTheme || 'light');
              })();
            `,
          }}
        />
        <CacheBuster />
        <ConsoleArtInit />
        <ErrorBoundary>
          {/* ✅ initialSession prop keeps the Navbar and Auth state in sync */}
          <AuthProvider initialSession={initialSession}>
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