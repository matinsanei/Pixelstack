"use client";

import React, { useState, useCallback, useEffect, createContext, useMemo } from "react";
import { logger } from '@/lib/logger';
import { COMPONENT_MAP, FallbackComponent } from "./ComponentMap";

// ============================================================================
// 1. تایپ‌ها و کانتکست (Types & Context)
// ============================================================================

interface BlockData {
  __component: string;
  id: string;
  [key: string]: unknown;
}

interface DynamicPageClientProps {
  initialLayout: BlockData[];
}

interface WishlistContextType {
  wishlistItems: string[];
  isInWishlist: (productId: string) => boolean;
  toggleWishlist: (productId: string) => void;
}

const WishlistContext = createContext<WishlistContextType>({
  wishlistItems: [],
  isInWishlist: () => false,
  toggleWishlist: () => {},
});

// ============================================================================
// 2. هوک‌های کمکی (Helper Hooks)
// ============================================================================

const useIsClient = () => {
  const [isClient, setIsClient] = useState(false);
  useEffect(() => {
    setIsClient(true);
  }, []);
  return isClient;
};

const useWishlist = () => {
  const [wishlistItems, setWishlistItems] = useState<string[]>([]);
  const isClient = useIsClient();

  useEffect(() => {
    if (isClient) {
      try {
        const savedWishlist = JSON.parse(localStorage.getItem("wishlistItems") || "[]");
        setWishlistItems(savedWishlist);
      } catch (error) {
        console.error('Error parsing wishlist from localStorage:', error);
      }
    }
  }, [isClient]);

  const toggleWishlist = useCallback((productId: string) => {
    setWishlistItems((prevItems) => {
      const newWishlist = prevItems.includes(productId)
        ? prevItems.filter((id) => id !== productId)
        : [...prevItems, productId];
      
      if (isClient) {
        localStorage.setItem("wishlistItems", JSON.stringify(newWishlist));
      }
      return newWishlist;
    });
  }, [isClient]);

  const isInWishlist = useCallback((productId: string) => {
    return wishlistItems.includes(productId);
  }, [wishlistItems]);

  return { wishlistItems, toggleWishlist, isInWishlist };
};

// ============================================================================
// 3. کامپوننت‌های کمکی (Helper Components)
// ============================================================================

const EmptyLayout = () => (
  <div className="flex flex-col items-center justify-center min-h-[50vh] text-center p-4">
    <svg className="w-16 h-16 text-red-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
    <h2 className="text-xl font-semibold text-gray-700">خطا در بارگذاری محتوای صفحه</h2>
    <p className="text-gray-500 mt-2">متاسفانه مشکلی در دریافت اطلاعات رخ داده است. لطفاً دوباره تلاش کنید.</p>
  </div>
);

// ============================================================================
// 4. کامپوننت اصلی (Main Component)
// ============================================================================

const DynamicPageClient: React.FC<DynamicPageClientProps> = ({ initialLayout: layout }) => {
  const { wishlistItems, toggleWishlist, isInWishlist } = useWishlist();

  const wishlistContextValue = useMemo(() => ({
    wishlistItems,
    toggleWishlist,
    isInWishlist
  }), [wishlistItems, toggleWishlist, isInWishlist]);

  const handleAddToCart = useCallback((productId: string, quantity: number = 1) => {
    logger.log(`Product ${productId} with quantity ${quantity} added to cart.`);
  }, []);

  // Transform daily-deal blocks to hot-deals format
  const transformedLayout = useMemo(() => {
    return layout.map(block => {
      if (block.__component === 'blocks.daily-deal' && Array.isArray(block.product)) {
        // Transform daily-deal to hot-deals format
        return {
          ...block,
          deals: block.product.map((p: any, index: number) => ({
            id: `${block.id}-${index}`,
            rank_text: `#${index + 1}`,
            product: [p],
            enrichedProduct: p.enrichedProduct || null
          }))
        };
      }
      return block;
    });
  }, [layout]);

  if (!transformedLayout || transformedLayout.length === 0) {
    return <EmptyLayout />;
  }

  return (
    <WishlistContext.Provider value={wishlistContextValue}>
      {/* ✅ تغییر اصلی اینجاست: 
        - تمام کلاس‌های مربوط به عرض (`max-w-7xl`), وسط‌چین کردن (`mx-auto`) و پدینگ افقی (`px-*`) حذف شدند.
        - فقط پدینگ عمودی (`py-*`) باقی مانده است.
      */}
      <div className="flex flex-col w-full">
        <main className="flex flex-col w-full">
          {transformedLayout.map((block) => {
            const { __component, id, ...rest } = block;
            const Component = COMPONENT_MAP[__component] || FallbackComponent;

            const componentProps = {
              ...rest,
              onAddToCart: handleAddToCart,
            };

            if (Component === FallbackComponent) {
              return <FallbackComponent key={id} componentName={__component} />;
            }
            
            return <Component key={id} {...componentProps} />;
          })}
        </main>
      </div>
    </WishlistContext.Provider>
  );
};

export default DynamicPageClient;