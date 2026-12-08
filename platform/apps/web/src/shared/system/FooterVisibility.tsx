'use client';
import dynamic from 'next/dynamic';
import { usePathname } from '@/i18n/navigation';
import { useShop } from '@/core/providers/ShopContext';
import { isSocialPath } from '@/lib/social-paths';

// Split the footer's JS out of the entry bundle (it hydrates below the fold on
// every page). ssr:true keeps its markup in the initial HTML — no visible
// change — only its JS/hydration is deferred to when the chunk loads.
const Footer = dynamic(() => import('@/shared/layout/Footer'), { ssr: true });

export default function FooterVisibility() {
  const pathname = usePathname();
  const shopId = useShop().id;
  if (pathname?.startsWith('/dashboard')) {
    return null;
  }
  // Social surface has no shop footer (its own minimal footer ships later).
  // The Artemify apex is social on every path.
  if (isSocialPath(pathname) || shopId === 'artemify') {
    return null;
  }
  const isCategories = pathname?.startsWith('/categories');
  return <Footer className={isCategories ? 'hidden lg:block' : ''} />;
}
