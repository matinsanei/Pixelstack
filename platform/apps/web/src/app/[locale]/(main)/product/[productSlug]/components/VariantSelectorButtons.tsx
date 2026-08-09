import React, { useMemo } from "react";
import { Variant } from "@/shared/types/variant";

interface VariantSelectorButtonsProps {
  variants: Variant[];
  onSelect: (variant: Variant) => void;
  selectedVariantId?: string;
}

interface SelectorOption {
  valueSlug: string;
  valueName: string;
  /** Swatch hex when the attribute values carry one */
  color?: string | null;
  variantIds: string[];
  anyInStock: boolean;
}

interface SelectorGroup {
  attributeSlug: string;
  attributeName: string;
  variantSelection: boolean;
  sortOrder?: number | null;
  options: SelectorOption[];
}

/**
 * Build per-attribute option groups from variant attribute selections.
 * Fully generic — no dependency on attribute slug/name/count.
 */
function buildGroups(variants: Variant[]): SelectorGroup[] {
  const map = new Map<string, SelectorGroup>();

  for (const variant of variants) {
    for (const attr of variant.attributes || []) {
      let group = map.get(attr.slug);
      if (!group) {
        group = {
          attributeSlug: attr.slug,
          attributeName: attr.name,
          variantSelection: !!attr.variantSelection,
          sortOrder: attr.sortOrder ?? null,
          options: [],
        };
        map.set(attr.slug, group);
      }

      for (const value of attr.values || []) {
        let option = group.options.find((o) => o.valueSlug === value.slug);
        if (!option) {
          option = {
            valueSlug: value.slug,
            valueName: value.name,
            color: value.value || null,
            variantIds: [],
            anyInStock: false,
          };
          group.options.push(option);
        }
        option.variantIds.push(variant.id);
        if (variant.quantityAvailable > 0) option.anyInStock = true;
      }
    }
  }

  const groups = [...map.values()];
  const hasSelectionFlag = groups.some((g) => g.variantSelection);
  const visibleGroups = hasSelectionFlag
    ? groups.filter((g) => g.variantSelection)
    : groups;

  return visibleGroups.sort(
    (a, b) =>
      (a.sortOrder ?? Number.MAX_SAFE_INTEGER) -
      (b.sortOrder ?? Number.MAX_SAFE_INTEGER)
  );
}

/**
 * Pick the best variant for a clicked option:
 * prefer in-stock variants, prefer the one that keeps the currently selected
 * variant's OTHER attribute values, fall back to first in-stock (or any).
 */
function pickVariant(
  variants: Variant[],
  clickedValueSlug: string,
  currentId?: string
): Variant | null {
  const candidates = variants.filter((v) =>
    (v.attributes || []).some((a) =>
      (a.values || []).some((value) => value.slug === clickedValueSlug)
    )
  );
  if (candidates.length === 0) return null;

  const inStock = candidates.filter((v) => v.quantityAvailable > 0);
  const pool = inStock.length > 0 ? inStock : candidates;

  if (currentId) {
    const current = variants.find((v) => v.id === currentId);
    if (current) {
      const otherValues = (current.attributes || [])
        .filter((a) => !(a.values || []).some((value) => value.slug === clickedValueSlug))
        .map((a) => ({
          slug: a.slug,
          valueSlugs: new Set((a.values || []).map((value) => value.slug)),
        }));

      const match = pool.find((v) =>
        otherValues.every(({ slug, valueSlugs }) => {
          const candidateVals = (v.attributes || [])
            .find((a) => a.slug === slug)
            ?.values?.map((value) => value.slug) || [];
          return candidateVals.some((s) => valueSlugs.has(s));
        })
      );
      if (match) return match;
    }
  }

  return pool[0] || null;
}

/**
 * VariantSelectorButtons
 *
 * Renders variant selection generically from variant attributes:
 * - One row per attribute, option chips (color swatches supported).
 * - Out-of-stock options are disabled and struck through.
 * - Falls back to plain variant-name buttons when variants carry no attributes.
 */
const VariantSelectorButtons: React.FC<VariantSelectorButtonsProps> = ({
  variants,
  onSelect,
  selectedVariantId,
}) => {
  const groups = useMemo(() => buildGroups(variants), [variants]);
  const hasAttributes = groups.length > 0;

  // Fallback: plain variant buttons (no attribute data available)
  if (!hasAttributes) {
    return (
      <div className="space-y-2.5">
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
                      ? "bg-gray-50 text-gray-300 border-gray-100 cursor-not-allowed line-through"
                      : isSelected
                        ? "bg-gray-900 text-white border-gray-900 shadow-md"
                        : "bg-white text-gray-700 border-gray-200 hover:border-gray-400 hover:bg-gray-50"
                  }
                `}
              >
                {variant.name}
                {!isAvailable && (
                  <span className="block text-[10px] mt-0.5 no-underline text-gray-300">
                    (Out of stock)
                  </span>
                )}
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
  }

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <div key={group.attributeSlug} className="space-y-1.5">
          <span className="text-xs font-semibold text-gray-500 dark:text-[#9CA3AF]">
            {group.attributeName}
          </span>
          <div className="flex flex-wrap gap-2">
            {group.options.map((option) => {
              const isSelected =
                !!selectedVariantId && option.variantIds.includes(selectedVariantId);
              const isAvailable = option.anyInStock;
              const showSwatch =
                !!option.color && /^#[0-9a-fA-F]{3,8}$/.test(option.color);

              return (
                <button
                  key={option.valueSlug}
                  onClick={() => {
                    const picked = pickVariant(
                      variants,
                      option.valueSlug,
                      selectedVariantId
                    );
                    if (picked) onSelect(picked);
                  }}
                  disabled={!isAvailable}
                  aria-label={`${group.attributeName}: ${option.valueName}`}
                  className={`
                    inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-xl border-2 transition-all duration-200
                    ${
                      !isAvailable
                        ? "bg-gray-50 text-gray-300 border-gray-100 cursor-not-allowed line-through"
                        : isSelected
                          ? "bg-gray-900 text-white border-gray-900 shadow-md"
                          : "bg-white text-gray-700 border-gray-200 hover:border-gray-400 hover:bg-gray-50"
                    }
                  `}
                >
                  {showSwatch && (
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0"
                      style={{ backgroundColor: option.color as string }}
                    />
                  )}
                  {option.valueName}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};

export default VariantSelectorButtons;