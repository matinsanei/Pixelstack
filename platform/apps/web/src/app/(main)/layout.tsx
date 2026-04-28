// src/shared/layout/MainLayout.tsx

"use client";

import React, { Suspense } from 'react';
import { usePathname } from 'next/navigation';
import MainHeader from '@/shared/layout/Mainheader';
import FooterVisibility from '@/shared/system/FooterVisibility';
import MobileFooter from '@/shared/layout/mobilefooter';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Extract metadata from child (optional, for hideFooter)
  type MaybeMetadata = { other?: { hideFooter?: string } } | undefined;
  const metadata = ((children as unknown as { props?: { childProp?: { segment?: { metadata?: MaybeMetadata } } } })
    ?.props?.childProp?.segment?.metadata) as MaybeMetadata;

  const isDashboardPage = pathname?.startsWith('/dashboard');
  const isProductDetailPage = pathname?.startsWith('/product/');
  const hideFooter = metadata?.other?.hideFooter === 'true';

  const useStickyHeader = pathname !== '/';

  return (
    <>
      {/* Hide navbar on mobile for dashboard */}
      {!isDashboardPage && (
        <Suspense fallback={<div className="h-[72px]" />}>
          <MainHeader variant={useStickyHeader ? 'sticky' : 'dynamic'} />
        </Suspense>
      )}

      {/* Mobile Dashboard Header placeholder */}
      {isDashboardPage && <div className="lg:hidden h-16"></div>}

      {/* Desktop Dashboard Header */}
      {isDashboardPage && (
        <div className="hidden lg:block">
          <Suspense fallback={<div className="h-[72px]" />}>
            <MainHeader variant={useStickyHeader ? 'sticky' : 'dynamic'} />
          </Suspense>
        </div>
      )}

      <main className=" bg-white dark:bg-[#0c0c0e] transition-colors duration-300">
        {children}
      </main>

      {/* Hide footer for dashboard, show for other pages */}
      {!hideFooter && !isDashboardPage && (
        <>
          <FooterVisibility />
          {!isProductDetailPage && <MobileFooter />}
        </>
      )}
    </>
  );
}