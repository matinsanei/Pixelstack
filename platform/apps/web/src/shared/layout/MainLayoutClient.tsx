'use client';

import React, { Suspense } from 'react';
import { usePathname } from '@/i18n/navigation';
import dynamic from 'next/dynamic';
import FooterVisibility from '@/shared/system/FooterVisibility';
import PageTransition from '@/shared/system/PageTransition';

const HeaderFallback = () => (
  <div className="fixed inset-x-0 top-0 z-50 h-14 bg-white dark:bg-[#000000] border-b border-gray-200 dark:border-white/10" aria-hidden="true" />
);

const MainHeader = dynamic(() => import('@/shared/layout/Mainheader'), {
  ssr: false,
  loading: () => <HeaderFallback />,
});

const MobileFooter = dynamic(() => import('@/shared/layout/mobilefooter'), {
  ssr: false,
});

export default function MainLayoutClient({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const isDashboardPage = pathname?.startsWith('/dashboard');
  const isProductDetailPage = pathname?.startsWith('/product/');
  const isCartPage = pathname?.startsWith('/cart');
  // Messenger and the Poe-style AI API Hub home are fullscreen: no site header/footer.
  const isMessagesPage = pathname?.startsWith('/messages');
  const isAiHubRoute = pathname?.startsWith('/ai');
  const hideChrome = isDashboardPage || isMessagesPage || isAiHubRoute;
  const useStickyHeader = pathname !== '/';

  return (
    <>
      {!hideChrome && (
        <Suspense fallback={<HeaderFallback />}>
          <MainHeader variant={useStickyHeader ? 'sticky' : 'dynamic'} />
        </Suspense>
      )}

      {isDashboardPage && (
        <div className="hidden lg:block">
          <Suspense fallback={<HeaderFallback />}>
            <MainHeader variant="sticky" />
          </Suspense>
        </div>
      )}

      <main className="bg-white dark:bg-[#000000] transition-colors duration-300">
        <PageTransition>{children}</PageTransition>
      </main>

      {!hideChrome && (
        <>
          <FooterVisibility />
          {/* سبد خرید فوتر چسبیده و کوچک دارد تا مسیر داشبورد باز باشد.
              صفحه محصول تمیز می‌ماند (StickyFooter خودش آنجاست) و خروج از
              طریق Breadcrumb انجام می‌شود */}
          {isCartPage ? (
            <MobileFooter forceDocked />
          ) : (
            !isProductDetailPage && <MobileFooter />
          )}
        </>
      )}
    </>
  );
}
