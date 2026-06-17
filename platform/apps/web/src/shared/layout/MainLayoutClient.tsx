'use client';

import React, { Suspense } from 'react';
import { usePathname } from 'next/navigation';
import MainHeader from '@/shared/layout/Mainheader';
import FooterVisibility from '@/shared/system/FooterVisibility';
import MobileFooter from '@/shared/layout/mobilefooter';

export default function MainLayoutClient({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const isDashboardPage = pathname?.startsWith('/dashboard');
  const isProductDetailPage = pathname?.startsWith('/product/');
  const useStickyHeader = pathname !== '/';

  return (
    <>
      {!isDashboardPage && (
        <Suspense fallback={<div className="h-[72px]" />}>
          <MainHeader variant={useStickyHeader ? 'sticky' : 'dynamic'} />
        </Suspense>
      )}

      {isDashboardPage && <div className="lg:hidden h-16" />}

      {isDashboardPage && (
        <div className="hidden lg:block">
          <Suspense fallback={<div className="h-[72px]" />}>
            <MainHeader variant="sticky" />
          </Suspense>
        </div>
      )}

      <main className="bg-white dark:bg-[#0c0c0e] transition-colors duration-300">
        {children}
      </main>

      {!isDashboardPage && (
        <>
          <FooterVisibility />
          {!isProductDetailPage && <MobileFooter />}
        </>
      )}
    </>
  );
}
