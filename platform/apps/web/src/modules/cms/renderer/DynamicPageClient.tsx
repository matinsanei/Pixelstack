import React, { FC } from "react";
import { COMPONENT_MAP, FallbackComponent } from "@/modules/cms/registry/ComponentMap";
import { BlockSection } from "@/modules/cms/renderer/BlockSection";

// Artemis enriched types
import {
  EnrichedCmsLayout,
  EnrichedBlock,
  EnrichedArtemisSlotBlock,
} from "@/modules/artemis/types";

// ------------------------------------------------------------
// Props
// ------------------------------------------------------------
interface DynamicPageClientProps {
  initialLayout: EnrichedCmsLayout;
}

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
// Main Server-Compatible Component (No Client-side bloat)
// ------------------------------------------------------------
const DynamicPageClient: FC<DynamicPageClientProps> = ({
  initialLayout: layout,
}) => {
  // ------------------------------------------------------------
  // Transform legacy DailyDeal block if needed
  // ------------------------------------------------------------
  const transformedLayout = (layout || []).map((block: EnrichedBlock) => {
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

  if (!transformedLayout?.length) return <EmptyLayout />;

  // ------------------------------------------------------------
  // Server-rendered Page Tree
  // ------------------------------------------------------------
  return (
    <div className="flex flex-col w-full">
      <main className="flex flex-col w-full">
        {transformedLayout.map((block: EnrichedBlock) => {
          const isArtemisBlock = block.type === "blocks.artemis-block";

          const componentIdentifier = isArtemisBlock
            ? "blocks.artemis-block"
            : (block as any).__component;

          const componentProps = isArtemisBlock
            ? (block as EnrichedArtemisSlotBlock).data
            : { ...block };

          const Component =
            COMPONENT_MAP[componentIdentifier] || FallbackComponent;

          const blockKey = `${componentIdentifier}:${block.id}`;

          if (Component === FallbackComponent) {
            return (
              <FallbackComponent
                key={blockKey}
                componentName={componentIdentifier}
              />
            );
          }

          return (
            <BlockSection key={blockKey} block={block as any}>
              <Component {...componentProps} />
            </BlockSection>
          );
        })}
      </main>
    </div>
  );
};

export default React.memo(DynamicPageClient);
