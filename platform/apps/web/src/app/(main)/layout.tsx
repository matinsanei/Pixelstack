"use client";

import React, { Suspense } from 'react';
import { usePathname } from 'next/navigation';
import MainHeader from '@/shared/layout/Mainheader';
import FooterVisibility from '@/shared/system/FooterVisibility';
import MobileFooter from '@/shared/layout/mobilefooter';

export default function MainLayout({ 
  children 
}: { 
  children: React.ReactNode,
}) {
  const pathname = usePathname();
  // Safely access possible metadata from the child without using `any`.
  type MaybeMetadata = { other?: { hideFooter?: string } } | undefined;
  const metadata = ((children as unknown as { props?: { childProp?: { segment?: { metadata?: MaybeMetadata } } } })
    ?.props?.childProp?.segment?.metadata) as MaybeMetadata;
  
  const isProductDetailPage = pathname?.startsWith('/product/');
  const isProductsPage = pathname === '/products';
  const isDashboardPage = pathname?.startsWith('/dashboard');
  const hideFooter = metadata?.other?.hideFooter === 'true';
  
  return (
    <>
      {/* Hide navbar on mobile for dashboard */}
      {!isDashboardPage && (
        <Suspense fallback={<div className="h-[72px]" />}>
          <MainHeader variant={isProductsPage ? 'sticky' : 'dynamic'} />
        </Suspense>
      )}
      
      {/* Mobile Dashboard Header - Removed, will be rendered by dashboard-client */}
      {isDashboardPage && (
        <div className="lg:hidden h-16"></div>
      )}
      
      {/* Desktop Dashboard Header */}
      {isDashboardPage && (
        <div className="hidden lg:block">
          <Suspense fallback={<div className="h-[72px]" />}>
            <MainHeader variant={isProductsPage ? 'sticky' : 'dynamic'} />
          </Suspense>
        </div>
      )}
      
      <main className="min-h-screen bg-white dark:bg-[#0c0c0e] transition-colors duration-300">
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