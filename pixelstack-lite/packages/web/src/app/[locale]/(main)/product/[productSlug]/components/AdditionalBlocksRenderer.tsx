// src/app/(main)/product/[productSlug]/components/AdditionalBlocksRenderer.tsx
import React from "react";
import { COMPONENT_MAP, FallbackComponent } from "@/modules/cms/registry/ComponentMap";

interface AdditionalBlocksRendererProps {
  blocks: any[];
  onAddToCart: (productId: string, qty?: number) => void;
}

const AdditionalBlocksRenderer: React.FC<AdditionalBlocksRendererProps> = ({ blocks, onAddToCart }) => {
  if (!blocks || blocks.length === 0) return null;

  const transformedBlocks = blocks.map((block: any) => {
    if (block.__component === "blocks.daily-deal" && !block.deals && Array.isArray(block.product)) {
      return {
        ...block,
        deals: block.product.map((p: any, idx: number) => ({
          id: `${block.id}-${idx}`,
          rank_text: `#${idx + 1}`,
          product: [p],
          enrichedProduct: p.enrichedProduct || null,
        })),
      };
    }
    return block;
  });

  return (
    <div className="space-y-8">
      {transformedBlocks.map((block: any) => {
        const isArtemis = block.type === "blocks.artemis-block";
        const componentIdentifier = isArtemis ? "blocks.artemis-block" : block.__component;
        const props = isArtemis ? block.data : { ...block };
        const Component = COMPONENT_MAP[componentIdentifier] || FallbackComponent;

        if (Component === FallbackComponent) {
          return (
            <FallbackComponent
              key={block.id}
              componentName={componentIdentifier}
            />
          );
        }

        return (
          <Component
            key={block.id}
            {...props}
            onAddToCart={onAddToCart}
          />
        );
      })}
    </div>
  );
};

export default AdditionalBlocksRenderer;