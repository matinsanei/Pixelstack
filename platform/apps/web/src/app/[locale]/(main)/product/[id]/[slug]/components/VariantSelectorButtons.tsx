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
  /** Absolute image URL when the swatch/file value has an uploaded image */
  image?: string | null;
  variantIds: string[];
  anyInStock: boolean;
}

interface SelectorGroup {
  attributeSlug: string;
  attributeName: string;
  attributeType: string;
  variantSelection: boolean;
  sortOrder?: number | null;
  options: SelectorOption[];
}

/**
 * Attribute types that are informational only — never variant selectors.
 * (matches Saleor input_type values, normalized to uppercase)
 */
const NON_SELECTOR_TYPES = new Set([
  "DATE",
  "DATE-TIME",
  "FILE",
  "RICH-TEXT",
  "REFERENCE",
  "REFERENCES",
  "SINGLE-REFERENCE",
]);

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
          attributeType: String(attr.type || "").toUpperCase(),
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
            image: value.fileUrl || null,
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

  // Drop informational attributes (dates, files, texts, ...) — they are not
  // variant selectors and should not render as clickable chips.
  // Priority: SWATCH first, then others (so user sees color first, then its sub-variants)
  return visibleGroups
    .filter((g) => !NON_SELECTOR_TYPES.has(g.attributeType))
    .sort((a, b) => {
      const aIsSwatch = a.attributeType === "SWATCH" ? 0 : 1;
      const bIsSwatch = b.attributeType === "SWATCH" ? 0 : 1;
      if (aIsSwatch !== bIsSwatch) return aIsSwatch - bIsSwatch;
      return (a.sortOrder ?? Number.MAX_SAFE_INTEGER) - (b.sortOrder ?? Number.MAX_SAFE_INTEGER);
    });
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
      // Find which attribute the clicked value belongs to (e.g. "color" or "packaging-type")
      // so we can keep the OTHER attributes' values — not filter by value presence.
      const clickedAttrSlug = candidates[0]?.attributes?.find((a) =>
        (a.values || []).some((value) => value.slug === clickedValueSlug)
      )?.slug;
      const otherValues = (current.attributes || [])
        .filter((a) => a.slug !== clickedAttrSlug)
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
 * - One row per selection-capable attribute; SWATCH attributes render as
 *   color circles, everything else as option chips.
 * - Informational attribute types (date, date-time, file, rich-text,
 *   plain-text, references) are excluded — they are not variant selectors.
 * - Out-of-stock options are disabled and struck through.
 * - Falls back to plain variant-name buttons when variants carry no
 *   selection attributes.
 */
const VariantSelectorButtons: React.FC<VariantSelectorButtonsProps> = ({
  variants,
  onSelect,
  selectedVariantId,
}) => {
  const groups = useMemo(() => buildGroups(variants), [variants]);
  const hasAttributes = groups.length > 0;
  const selectedVariant = variants.find((v) => v.id === selectedVariantId);

  // Fallback: per-variant grouped buttons (used when attributes are scattered per-variant)
  if (!hasAttributes) {
    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap gap-2">
          {variants.map((variant) => {
            const isSelected = variant.id === selectedVariantId;
            const isAvailable = variant.quantityAvailable > 0;
            const swatchAttr = (variant.attributes || []).find(
              (a) => String(a.type || "").toUpperCase() === "SWATCH"
            );
            const swatchVal = swatchAttr?.values?.[0];
            const swatchColor = swatchVal?.value || null;
            const swatchImage = swatchVal?.fileUrl || null;
            const swatchName = swatchVal?.name || null;
            const hexOk = swatchColor && /^#[0-9a-fA-F]{3,8}$/.test(swatchColor);

            return (
              <button
                key={variant.id}
                onClick={() => onSelect(variant)}
                disabled={!isAvailable}
                className={`
                  relative inline-flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium rounded-xl border-2 transition-all duration-200
                  ${
                    !isAvailable
                      ? "bg-zinc-100 dark:bg-white/[0.04] text-zinc-400 dark:text-zinc-500 border-zinc-200 dark:border-white/10 cursor-not-allowed line-through opacity-60"
                      : isSelected
                        ? "bg-zinc-900 dark:bg-indigo-600 text-white border-zinc-900 dark:border-indigo-500 shadow-md"
                        : "bg-white dark:bg-[#18181D] text-zinc-700 dark:text-zinc-200 border-zinc-200 dark:border-white/15 hover:border-zinc-400 dark:hover:border-white/30 hover:bg-zinc-50 dark:hover:bg-white/[0.06]"
                  }
                `}
              >
                {swatchVal && (
                  <span
                    className="w-6 h-6 rounded-full border-2 border-black/10 dark:border-white/20 shrink-0 overflow-hidden flex items-center justify-center"
                    style={{ backgroundColor: hexOk ? swatchColor : "#e5e7eb" }}
                    title={swatchName || undefined}
                  >
                    {swatchImage && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={swatchImage} alt={swatchName || ""} className="w-full h-full object-cover" />
                    )}
                  </span>
                )}
                <span>{variant.name}</span>
                {!isAvailable && (
                  <span className="block text-[10px] mt-0.5 no-underline text-zinc-400 dark:text-zinc-500">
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

  // Prioritized matrix: swatch first, then sub-variants filtered by selected swatch
  const swatchGroup = groups.find((g) => g.attributeType === "SWATCH");
  const selectedSwatchSlug = selectedVariant
    ? (selectedVariant.attributes || [])
        .find((a) => a.slug === swatchGroup?.attributeSlug)
        ?.values?.[0]?.slug || null
    : null;

  return (
    <div className="space-y-4">
      {groups.map((group) => {
        const isSwatch = group.attributeType === "SWATCH";
        // For non-swatch groups (e.g. packaging), show only options compatible with the selected swatch
        const displayOptions = !isSwatch && selectedSwatchSlug
          ? group.options.filter((opt) =>
              opt.variantIds.some((id) => {
                const v = variants.find((x) => x.id === id);
                return (v?.attributes || []).some(
                  (a) =>
                    a.slug === swatchGroup?.attributeSlug &&
                    (a.values || []).some((val) => val.slug === selectedSwatchSlug)
                );
              })
            )
          : group.options;

        // If filtering leaves no options (should not happen), fallback to all
        const optionsToRender = displayOptions.length > 0 ? displayOptions : group.options;

        return (
          <div key={group.attributeSlug} className="space-y-1.5">
            <span className="text-xs font-semibold text-gray-500 dark:text-[#9CA3AF]">
              {group.attributeName}
            </span>
            <div className="flex flex-wrap gap-2">
              {optionsToRender.map((option) => {
                // Highlight only the value actually set on the selected variant.
                // For single-value types (swatch/dropdown/boolean/numeric) the
                // first assigned value is the representative one — this avoids
                // lighting up every chip when variants share attribute values.
                const attrOnSelected = (selectedVariant?.attributes || []).find(
                  (a) => a.slug === group.attributeSlug
                );
                const isMulti = group.attributeType === "MULTISELECT";
                const isSelected =
                  !!selectedVariantId &&
                  (isMulti
                    ? (attrOnSelected?.values || []).some(
                        (v) => v.slug === option.valueSlug
                      )
                    : attrOnSelected?.values?.[0]?.slug === option.valueSlug);
                const isAvailable = option.anyInStock;
                const hexColor =
                  option.color && /^#[0-9a-fA-F]{3,8}$/.test(option.color)
                    ? option.color
                    : null;

                const handleClick = () => {
                  const picked = pickVariant(
                    variants,
                    option.valueSlug,
                    selectedVariantId
                  );
                  if (picked) onSelect(picked);
                };

                if (isSwatch) {
                  return (
                    <button
                      key={option.valueSlug}
                      onClick={handleClick}
                      disabled={!isAvailable}
                      aria-label={`${group.attributeName}: ${option.valueName}`}
                      title={option.valueName}
                      className={`
                        relative flex flex-col items-center gap-1 px-1.5 py-1.5 rounded-xl border-2 transition-all duration-200
                        ${
                          !isAvailable
                            ? "opacity-40 cursor-not-allowed"
                            : isSelected
                              ? "border-gray-900 dark:border-white bg-gray-50 dark:bg-white/5 shadow-md"
                              : "border-transparent hover:border-gray-300 dark:hover:border-white/20 bg-transparent"
                        }
                      `}
                    >
                      <span
                        className={`w-9 h-9 rounded-full border-2 border-black/10 dark:border-white/20 shrink-0 overflow-hidden ${
                          isAvailable ? "" : "grayscale"
                        }`}
                        style={{
                          backgroundColor: hexColor || "#e5e7eb",
                        }}
                      >
                        {option.image && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={option.image}
                            alt={option.valueName}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                        )}
                      </span>
                      <span className="text-[11px] text-gray-600 dark:text-[#BDBDBD] max-w-[64px] truncate">
                        {option.valueName}
                      </span>
                    </button>
                  );
                }

                return (
                  <button
                    key={option.valueSlug}
                    onClick={handleClick}
                    disabled={!isAvailable}
                    aria-label={`${group.attributeName}: ${option.valueName}`}
                    className={`
                      inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-xl border-2 transition-all duration-200
                      ${
                        !isAvailable
                          ? "bg-zinc-100 dark:bg-white/[0.04] text-zinc-400 dark:text-zinc-500 border-zinc-200 dark:border-white/10 cursor-not-allowed line-through opacity-60"
                          : isSelected
                            ? "bg-zinc-900 dark:bg-indigo-600 text-white border-zinc-900 dark:border-indigo-500 shadow-md"
                            : "bg-white dark:bg-[#18181D] text-zinc-700 dark:text-zinc-200 border-zinc-200 dark:border-white/15 hover:border-zinc-400 dark:hover:border-white/30 hover:bg-zinc-50 dark:hover:bg-white/[0.06]"
                      }
                    `}
                  >
                    {hexColor && (
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0"
                        style={{ backgroundColor: hexColor }}
                      />
                    )}
                    {option.valueName}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default VariantSelectorButtons;
