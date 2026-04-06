'use client';
import Footer from '@/shared/layout/Footer';
import { usePathname } from 'next/navigation';

export default function FooterVisibility() {
  const pathname = usePathname();
  // Hide footer in categories and dashboard pages
  if (!pathname.includes('categories') && !pathname.includes('dashboard')) {
    return <Footer />;
  }
  return null;
}
