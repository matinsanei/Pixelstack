import React from 'react';
import MainLayoutClient from '@/shared/layout/MainLayoutClient';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  // ShopProvider lives higher ([locale]/layout) so cart/auth UI below all see it.
  return <MainLayoutClient>{children}</MainLayoutClient>;
}
