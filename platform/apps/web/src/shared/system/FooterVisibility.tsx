'use client';
import Footer from '@/shared/layout/Footer';
import { usePathname } from 'next/navigation';

export default function FooterVisibility() {
  const pathname = usePathname();
  if (pathname?.startsWith('/dashboard')) {
    return null;
  }
  const isCategories = pathname?.startsWith('/categories');
  return <Footer className={isCategories ? 'hidden lg:block' : ''} />;
}
