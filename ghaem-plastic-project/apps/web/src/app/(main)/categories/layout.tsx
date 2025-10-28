import React from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'دسته‌بندی محصولات | IgniteStackیک',
  description: 'مشاهده و جستجو در دسته‌بندی‌های محصولات IgniteStackیک',
};

export default function CategoriesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col min-h-screen">
      <main className="flex-grow">{children}</main>
      {/* Footer is intentionally hidden in this layout */}
    </div>
  );
}
