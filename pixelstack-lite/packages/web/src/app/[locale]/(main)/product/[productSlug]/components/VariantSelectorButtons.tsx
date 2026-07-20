import React from 'react';
import { Variant } from '@/shared/types/variant';

interface VariantSelectorButtonsProps {
  variants: Variant[];
  onSelect: (variant: Variant) => void;
  selectedVariantId?: string;
}

/**
 * VariantSelectorButtons
 *
 * UI component for selecting product variants.
 * Displays available variants as interactive buttons and visually indicates:
 * - Selected variant
 * - Out-of-stock variants
 *
 * Behavior:
 * - Disabled variants cannot be selected.
 * - Selected variant is highlighted and marked with a check indicator.
 */

const VariantSelectorButtons: React.FC<VariantSelectorButtonsProps> = ({
  variants,
  onSelect,
  selectedVariantId,
}) => (
  <div className="space-y-2.5">
    {/* Variant selection label */}
    <label className="block text-sm font-semibold text-gray-800">
      Select Variant
    </label>

    <div className="flex flex-wrap gap-2">
      {variants.map((variant) => {
        const isSelected = variant.id === selectedVariantId;
        const isAvailable = variant.quantityAvailable > 0;

        return (
          <button
            key={variant.id}
            onClick={() => onSelect(variant)}
            disabled={!isAvailable}
            className={`
              relative px-4 py-2.5 text-sm font-medium rounded-xl border-2 transition-all duration-200
              ${
                !isAvailable
                  ? 'bg-gray-50 text-gray-300 border-gray-100 cursor-not-allowed line-through'
                  : isSelected
                  ? 'bg-gray-900 text-white border-gray-900 shadow-md'
                  : 'bg-white text-gray-700 border-gray-200 hover:border-gray-400 hover:bg-gray-50'
              }
            `}
          >
            {variant.name}

            {/* Out-of-stock indicator */}
            {!isAvailable && (
              <span className="block text-[10px] mt-0.5 no-underline text-gray-300">
                (Out of stock)
              </span>
            )}

            {/* Selected variant indicator */}
            {isSelected && isAvailable && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 rounded-full border-2 border-white flex items-center justify-center">
                <svg width="8" height="8" viewBox="0 0 12 12" fill="none">
                  <path
                    d="M2 6L5 9L10 3"
                    stroke="white"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            )}
          </button>
        );
      })}
    </div>
  </div>
);

export default VariantSelectorButtons;
