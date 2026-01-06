// مسیر صحیح: src/app/layout.tsx

import "./globals.css";
import type { Viewport } from 'next';
import { Toaster } from "sonner";
import { ApolloWrapper } from "@/lib/apollo-wrapper";
import { AuthProvider } from "@/contexts/AuthContext";
import { CartProvider } from "@/contexts/CartContext";
import { getServerSession } from "@/lib/auth";
import type { User } from "@/types";
import PerformanceDashboard from "@/components/PerformanceDashboard";

// Force dynamic rendering since we use getServerSession which calls headers()
export const dynamic = 'force-dynamic';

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
  const session = await getServerSession();

  // زبان و تم را از session کاربر یا مقادیر پیش‌فرض می‌خوانیم
  const user = session?.user as User | undefined;
  const lang = user?.settings?.language || 'fa';
  const theme = user?.settings?.theme || 'light';
  const dir = lang === 'fa' ? 'rtl' : 'ltr';

  // مسیر فعلی را از window.location.pathname یا usePathname بگیرید
  // چون این فایل سروری است، باید از client component برای شرط استفاده کنیم
  return (
    // مقادیر داینامیک به تگ <html> پاس داده شده و هشدار هیدراتاسیون خاموش شده است
    <html lang={lang} dir={dir} className={theme === 'dark' ? 'dark' : ''} suppressHydrationWarning>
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
                  var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                  setTheme(prefersDark ? 'dark' : 'light');
                }
              })();
            `,
          }}
        />
        <ApolloWrapper>
          <AuthProvider initialSession={session}>
            <CartProvider>
              <Toaster position="bottom-right" richColors duration={3000} />
              {children}
              {/* <PerformanceDashboard /> */}
            </CartProvider>
          </AuthProvider>
        </ApolloWrapper>
      </body>
    </html>
  );
}