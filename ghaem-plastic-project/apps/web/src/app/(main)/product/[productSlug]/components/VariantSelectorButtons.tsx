// src/app/(main)/product/[productSlug]/components/VariantSelectorButtons.tsx

import React from 'react';
import { Variant } from '@/types/variant'; // ✅ Import Variant from the canonical source

interface VariantSelectorButtonsProps {
  variants: Variant[];
  onSelect: (variant: Variant) => void;
  selectedVariantId?: string;
}

const VariantSelectorButtons: React.FC<VariantSelectorButtonsProps> = ({
  variants,
  onSelect,
  selectedVariantId,
}) => (
  <div>
    <label className="block text-sm font-medium text-gray-800 mb-2">انتخاب مدل:</label>
    <div className="flex flex-wrap gap-2">
      {variants.map((variant) => {
        const isSelected = variant.id === selectedVariantId;
        const isAvailable = variant.quantityAvailable > 0;
        return (
          <button
            key={variant.id}
            onClick={() => onSelect(variant)}
            disabled={!isAvailable}
            className={`px-4 py-2 text-sm font-medium rounded-full border transition-all duration-200
              ${!isAvailable ? 'bg-gray-100 text-gray-400 line-through cursor-not-allowed' : ''}
              ${isAvailable && isSelected ? 'bg-primary-600 text-white border-primary-600' : ''}
              ${isAvailable && !isSelected ? 'bg-white text-gray-700 border-gray-300 hover:border-primary-500' : ''}
            `}
          >
            {variant.name} {!isAvailable && '(ناموجود)'}
          </button>
        );
      })}
    </div>
  </div>
);

export default VariantSelectorButtons;