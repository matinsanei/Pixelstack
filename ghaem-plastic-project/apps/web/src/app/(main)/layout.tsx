"use client";

import React, { Suspense } from 'react';
import { usePathname } from 'next/navigation';
import MainHeader from '@/components/ui/Mainheader';
import FooterVisibility from '@/components/FooterVisibility';
import MobileFooter from '@/components/ui/mobilefooter';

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
      <Suspense fallback={<div className="h-[72px]" />}>
        <MainHeader variant={isProductsPage ? 'sticky' : 'dynamic'} />
      </Suspense>
      
      {/* این padding-top همچنان لازم است تا محتوای اصلی زیر هدر قرار نگیرد */}
      <main className="min-h-screen bg-background pt-18">
        {children}
      </main>
      
      {/* Remove both footers for dashboard page */}
      {!hideFooter && !isDashboardPage && (
        <>
          <FooterVisibility />
          {!isProductDetailPage && <MobileFooter />}
        </>
      )}
    </>
  );
}