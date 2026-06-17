import React from 'react';
import MainLayoutClient from '@/shared/layout/MainLayoutClient';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  return <MainLayoutClient>{children}</MainLayoutClient>;
}
