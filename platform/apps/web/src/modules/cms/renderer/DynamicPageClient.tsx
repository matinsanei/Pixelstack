"use client";

import React, {
  useState,
  useCallback,
  useEffect,
  createContext,
  useMemo,
  useRef,
  FC,
} from "react";

import { logger } from "@/lib/logger";
import { COMPONENT_MAP, FallbackComponent } from "@/modules/cms/registry/ComponentMap";

// Artemis enriched types
import {
  EnrichedCmsLayout,
  EnrichedBlock,
  EnrichedArtemisSlotBlock,
} from "@/modules/artemis/types";

// ------------------------------------------------------------
// Wishlist Context
// ------------------------------------------------------------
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

// ------------------------------------------------------------
// Props
// ------------------------------------------------------------
interface DynamicPageClientProps {
  initialLayout: EnrichedCmsLayout;
}

// ------------------------------------------------------------
// Hooks
// ------------------------------------------------------------
const useIsClient = () => {
  const [isClient, setIsClient] = useState(false);
  useEffect(() => setIsClient(true), []);
  return isClient;
};

const useWishlist = () => {
  const [wishlistItems, setWishlistItems] = useState<string[]>([]);
  const isClient = useIsClient();

  useEffect(() => {
    if (isClient) {
      try {
        const savedWishlist = JSON.parse(
          localStorage.getItem("wishlistItems") || "[]"
        );
        setWishlistItems(savedWishlist);
      } catch (error) {
        console.error("Failed to parse wishlist:", error);
      }
    }
  }, [isClient]);

  const toggleWishlist = useCallback(
    (productId: string) => {
      setWishlistItems((prev) => {
        const newList = prev.includes(productId)
          ? prev.filter((id) => id !== productId)
          : [...prev, productId];

        if (isClient) {
          localStorage.setItem("wishlistItems", JSON.stringify(newList));
        }

        return newList;
      });
    },
    [isClient]
  );

  const isInWishlist = useCallback(
    (productId: string) => wishlistItems.includes(productId),
    [wishlistItems]
  );

  return { wishlistItems, toggleWishlist, isInWishlist };
};

// ------------------------------------------------------------
// Empty Layout
// ------------------------------------------------------------
const EmptyLayout: FC = () => (
  <div className="flex flex-col items-center justify-center min-h-[50vh] text-center p-4">
    <svg
      className="w-16 h-16 text-red-400 mb-4"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
    <h2 className="text-xl font-semibold text-gray-700">
      Page Content Failed to Load
    </h2>
    <p className="text-gray-500 mt-2">
      An unexpected error occurred. Please try again.
    </p>
  </div>
);

// ------------------------------------------------------------
// LazyBlock — IntersectionObserver gate for below-fold blocks
// Renders a lightweight placeholder until the block is near viewport.
// ------------------------------------------------------------
const LazyBlock: FC<{ children: React.ReactNode; index: number }> = ({
  children,
  index,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState(index < 2);

  useEffect(() => {
    if (isVisible) return;
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '300px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isVisible]);

  if (!isVisible) {
      return (
        <div ref={ref} className="w-full min-h-[200px]" aria-hidden="true" style={{ contain: 'layout' }} />
      );
  }

  return <div ref={ref}>{children}</div>;
};

// ------------------------------------------------------------
// Main Component
// ------------------------------------------------------------
const DynamicPageClient: FC<DynamicPageClientProps> = ({
  initialLayout: layout,
}) => {
  const { wishlistItems, toggleWishlist, isInWishlist } = useWishlist();

  const wishlistContextValue = useMemo(
    () => ({
      wishlistItems,
      toggleWishlist,
      isInWishlist,
    }),
    [wishlistItems, toggleWishlist, isInWishlist]
  );

  const handleAddToCart = useCallback((productId: string, quantity = 1) => {
    logger.log(`Product ${productId} added to cart (qty: ${quantity})`);
  }, []);

  // ------------------------------------------------------------
  // Transform legacy DailyDeal block if needed
  // ------------------------------------------------------------
  const transformedLayout = useMemo(() => {
    return layout.map((block: EnrichedBlock) => {
      if ("__component" in block && block.__component === "blocks.daily-deal") {
        const legacy = block as any;

        if (Array.isArray(legacy.deals)) return block;

        if (Array.isArray(legacy.product)) {
          return {
            ...block,
            deals: legacy.product.map((p: any, index: number) => ({
              id: `${block.id}-${index}`,
              rank_text: `#${index + 1}`,
              product: [p],
              enrichedProduct: p.enrichedProduct || null,
            })),
          };
        }
      }

      return block;
    });
  }, [layout]);

  if (!transformedLayout?.length) return <EmptyLayout />;

  // ------------------------------------------------------------
  // Final Render
  // ------------------------------------------------------------
  return (
    <WishlistContext.Provider value={wishlistContextValue}>
      <div className="flex flex-col w-full">
        <main className="flex flex-col w-full">
          {transformedLayout.map((block: EnrichedBlock, index: number) => {
            /**
             * ------------------------------------------------------------
             * ARTEMIS INTEGRATION – FINAL STEP
             * ------------------------------------------------------------
             * Correct Artemis identifier:
             *    block.type === 'blocks.artemis-block'
             *
             * correct props:
             *    (block as EnrichedArtemisSlotBlock).data
             * ------------------------------------------------------------
             */

            const isArtemisBlock = block.type === "blocks.artemis-block";

            const componentIdentifier = isArtemisBlock
              ? "blocks.artemis-block"
              : (block as any).__component;

            const componentProps = isArtemisBlock
              ? (block as EnrichedArtemisSlotBlock).data
              : { ...block };

            const Component =
              COMPONENT_MAP[componentIdentifier] || FallbackComponent;

            if (Component === FallbackComponent) {
              return (
                <FallbackComponent
                  key={block.id}
                  componentName={componentIdentifier}
                />
              );
            }

            return (
              <LazyBlock key={block.id} index={index}>
                <Component
                  {...componentProps}
                  onAddToCart={handleAddToCart}
                />
              </LazyBlock>
            );
          })}
        </main>
      </div>
    </WishlistContext.Provider>
  );
};

export default DynamicPageClient;
