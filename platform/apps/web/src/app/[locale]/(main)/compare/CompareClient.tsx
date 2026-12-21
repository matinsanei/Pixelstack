"use client";

import React, { useState, useEffect, useCallback, useMemo, memo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import SmartImage from "@/shared/ui/SmartImage";
import Icon from "@/shared/ui/AppIcon";
import { productHref } from "@/shared/utils/product-url";
import { formatMoney } from "@/lib/format-money";
import { useLocale, useTranslations } from "next-intl";

// ═══════════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════════

const MAX_COMPARE_PRODUCTS = 4;
const NAVBAR_HEIGHT = 60; // pixels reserved for the global navbar
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '';

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

type AttributeType = "text" | "number" | "boolean" | "price" | "rating" | "list";

interface ProductAttribute {
  key: string;
  label: string;
  value: string | number | boolean | null;
  type: AttributeType;
  category?: string;
}

interface Product {
  id: string;
  name: string;
  slug: string;
  globalId?: string;
  image?: string;
  price?: number;
  originalPrice?: number;
  rating?: number;
  attributes: ProductAttribute[];
}

interface ComparisonData {
  products: Product[];
  categories: string[];
}

type FetchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; products: Product[] }
  | { status: "error"; message: string };

// ═══════════════════════════════════════════════════════════════════════════════
// CUSTOM HOOKS
// ═══════════════════════════════════════════════════════════════════════════════

function useProductComparison(slugs: string[], t: (key: string, values?: any) => string) {
  const [fetchState, setFetchState] = useState<FetchState>({ status: "idle" });
  const slugsKey = slugs.join(",");

  useEffect(() => {
    if (slugs.length === 0) {
      setFetchState({
        status: "error",
        message: t("errorNoProducts"),
      });
      return;
    }

    const controller = new AbortController();

    const fetchProducts = async () => {
      setFetchState({ status: "loading" });
      try {
        const results = await Promise.all(
          slugs.map(async (slug) => {
            const res = await fetch(
              `${API_BASE_URL}/api/products/${slug}?channel=default-channel`,
              { signal: controller.signal }
            );
            if (!res.ok) throw new Error(`HTTP ${res.status} for ${slug}`);
            return transformToCompareProduct(await res.json(), t);
          })
        );
        setFetchState({ status: "success", products: results });
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setFetchState({
          status: "error",
          message: t("errorLoadFailed"),
        });
      }
    };

    fetchProducts();
    return () => controller.abort();
  }, [slugsKey, slugs, t]);

  return fetchState;
}

function transformToCompareProduct(data: any, t: (key: string, values?: any) => string): Product {
  const attributes: ProductAttribute[] = [];
  const gi = t("categories.generalInfo");

  if (data.price) {
    attributes.push({
      key: "price", label: t("attrs.price"), value: data.price,
      type: "price", category: gi,
    });
  }
  if (data.originalPrice && data.originalPrice > data.price) {
    const discount = Math.round(((data.originalPrice - data.price) / data.originalPrice) * 100);
    attributes.push({
      key: "discount", label: t("attrs.discount"), value: `${discount}%`,
      type: "text", category: gi,
    });
  }
  if (data.rating) {
    attributes.push({
      key: "rating", label: t("attrs.rating"), value: data.rating,
      type: "rating", category: gi,
    });
  }
  if (data.category?.name) {
    attributes.push({
      key: "category", label: t("attrs.category"), value: data.category.name,
      type: "text", category: gi,
    });
  }
  if (data.isAvailable !== undefined) {
    attributes.push({
      key: "availability", label: t("attrs.availability"),
      value: data.isAvailable,
      type: "boolean", category: gi,
    });
  }
  if (data.description && typeof data.description === "string") {
    attributes.push({
      key: "description", label: t("attrs.description"),
      value: data.description.slice(0, 200),
      type: "text", category: gi,
    });
  }

  // Fully dynamic product-level attributes from the API
  if (Array.isArray(data.attributes)) {
    for (const attr of data.attributes) {
      if (!attr || !attr.name) continue;
      const attrValues: Array<{ name?: string }> = Array.isArray(attr.values)
        ? attr.values
        : [];
      attributes.push({
        key: attr.slug || attr.name,
        label: attr.name,
        value: attrValues.map((v) => v.name).filter(Boolean).join(", "),
        type: "text",
        category: t("categories.attributes"),
      });
    }
  }

  const thumbnail = data.media?.[0]?.url || data.thumbnail?.url;

  return {
    id: data.slug,
    globalId: data.globalId,
    name: data.name,
    slug: data.slug,
    image: thumbnail,
    price: data.price,
    originalPrice: data.originalPrice,
    rating: data.rating,
    attributes,
  };
}

function useComparisonFilters(products: Product[]) {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [showDifferencesOnly, setShowDifferencesOnly] = useState(false);

  const categories = useMemo<string[]>(() => {
    const cats = new Set<string>();
    products.forEach((p) =>
      p.attributes.forEach((a) => {
        if (a.category) cats.add(a.category);
      })
    );
    return ["all", ...Array.from(cats)];
  }, [products]);

  const allAttributeMap = useMemo(() => {
    const map = new Map<string, ProductAttribute>();
    products.forEach((p) =>
      p.attributes.forEach((a) => {
        if (!map.has(a.key)) map.set(a.key, a);
      })
    );
    return map;
  }, [products]);

  const filteredAttributes = useMemo<ProductAttribute[]>(() => {
    let attrs = Array.from(allAttributeMap.values());

    if (selectedCategory !== "all") {
      attrs = attrs.filter((a) => a.category === selectedCategory);
    }

    if (showDifferencesOnly) {
      attrs = attrs.filter((attr) => {
        const values = products.map(
          (p) => p.attributes.find((a) => a.key === attr.key)?.value ?? null
        );
        return new Set(values.map(String)).size > 1;
      });
    }

    return attrs;
  }, [allAttributeMap, selectedCategory, showDifferencesOnly, products]);

  return {
    categories,
    filteredAttributes,
    selectedCategory,
    setSelectedCategory,
    showDifferencesOnly,
    setShowDifferencesOnly,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// UTILITY
// ═══════════════════════════════════════════════════════════════════════════════

function formatValue(
  attr: ProductAttribute,
  value: string | number | boolean | null | string[] | undefined,
  locale: string
): React.ReactNode {
  if (value === null || value === undefined) {
    return (
      <span className="text-gray-400 dark:text-gray-500 select-none">—</span>
    );
  }

  switch (attr.type) {
    case "price":
      return typeof value === "number" ? (
        <span className="font-bold text-[#425531] dark:text-[#A3BC88] tabular-nums">
          {formatMoney(value, undefined, locale)}
        </span>
      ) : (
        <span className="text-[var(--text-muted)] select-none">—</span>
      );

    case "boolean":
      return value ? (
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#5B7344]/15 dark:bg-[#8CA86E]/20">
          <Icon name="Check" size={15} className="text-[#425531] dark:text-[#A3BC88]" />
        </span>
      ) : (
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#B84A39]/12 dark:bg-[#D87F5C]/15">
          <Icon name="X" size={15} className="text-[#B84A39] dark:text-[#E59384]" />
        </span>
      );

    case "rating":
      return (
        <span className="inline-flex items-center gap-1 tabular-nums">
          <Icon name="Star" size={14} className="text-[#C98A2E] fill-current" />
          <span className="text-sm font-medium text-[var(--text-primary)]">
            {value}
          </span>
        </span>
      );

    case "list":
      return (
        <span className="text-sm text-[var(--text-secondary)]">
          {Array.isArray(value) ? value.join(", ") : String(value)}
        </span>
      );

    default:
      return (
        <span className="text-sm text-[var(--text-primary)]">
          {String(value)}
        </span>
      );
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export default function CompareClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const t = useTranslations("compare");

  const slugs = useMemo(
    () => (searchParams.get("products")?.split(",").filter(Boolean) ?? []),
    [searchParams]
  );

  const fetchState = useProductComparison(slugs, t);
  const products = fetchState.status === "success" ? fetchState.products : [];

  const {
    categories,
    filteredAttributes,
    selectedCategory,
    setSelectedCategory,
    showDifferencesOnly,
    setShowDifferencesOnly,
  } = useComparisonFilters(products);

  const handleRemoveProduct = useCallback(
    (productSlug: string) => {
      const newSlugs = slugs.filter((s) => s !== productSlug);
      if (newSlugs.length === 0) {
        router.push("/products");
      } else {
        router.push(`/compare?products=${newSlugs.join(",")}`);
      }
    },
    [slugs, router]
  );

  const handleAddProduct = useCallback(() => {
    router.push("/products");
  }, [router]);

  if (fetchState.status === "loading" || fetchState.status === "idle") {
    return <ComparePageSkeleton />;
  }

  if (fetchState.status === "error") {
    return (
      <CompareError
        message={fetchState.message}
        onBack={() => router.push("/products")}
      />
    );
  }

  return (
    <div
      className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]"
      style={{ paddingTop: NAVBAR_HEIGHT }}
    >
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <CompareHeader
          productCount={products.length}
          onBack={() => router.back()}
        />

        <FilterBar
          categories={categories}
          selectedCategory={selectedCategory}
          onCategoryChange={setSelectedCategory}
          showDifferencesOnly={showDifferencesOnly}
          onToggleDifferences={setShowDifferencesOnly}
        />

        {/* Desktop */}
        <div className="hidden lg:block mt-5 overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <CompareTable
            products={products}
            filteredAttributes={filteredAttributes}
            onRemove={handleRemoveProduct}
            onAdd={handleAddProduct}
          />
        </div>

        {/* Mobile */}
        <div className="lg:hidden mt-6 space-y-4">
          {products.map((product) => (
            <MobileProductCard
              key={product.id}
              product={product}
              filteredAttributes={filteredAttributes}
              onRemove={() => handleRemoveProduct(product.id)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SUB-COMPONENTS
// ═══════════════════════════════════════════════════════════════════════════════

const CompareHeader = memo(function CompareHeader({
  productCount,
  onBack,
}: {
  productCount: number;
  onBack: () => void;
}) {
  const t = useTranslations("compare");
  return (
    <div className="flex items-center justify-between gap-4 pb-5 mb-5 border-b border-[var(--border-subtle)]">
      <div>
        <h1 className="font-heading text-2xl md:text-3xl font-bold text-[var(--text-primary)] mb-1">
          {t("title")}
        </h1>
        <p className="text-sm text-[var(--text-muted)] tabular-nums">
          {t("subtitle", { count: productCount })}
        </p>
      </div>
      <button
        onClick={onBack}
        className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[#5B7344] dark:hover:border-[#8CA86E] transition-colors duration-150 enabled:active:scale-[0.96]"
        aria-label={t("goBack")}
      >
        <Icon name="ArrowLeft" size={16} className="rtl:rotate-180" />
        <span className="hidden sm:inline">{t("back")}</span>
      </button>
    </div>
  );
});

// ─────────────────────────────────────────────────────────────────────────────

const FilterBar = memo(function FilterBar({
  categories,
  selectedCategory,
  onCategoryChange,
  showDifferencesOnly,
  onToggleDifferences,
}: {
  categories: string[];
  selectedCategory: string;
  onCategoryChange: (cat: string) => void;
  showDifferencesOnly: boolean;
  onToggleDifferences: (val: boolean) => void;
}) {
  const t = useTranslations("compare");
  return (
    <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between bg-[var(--bg-surface)] rounded-xl p-3.5 border border-[var(--border-subtle)]">
      <div
        className="flex items-center gap-1.5 flex-wrap"
        role="group"
        aria-label={t("filterByCategory")}
      >
        {categories.map((cat) => {
          const isActive = selectedCategory === cat;
          return (
            <button
              key={cat}
              onClick={() => onCategoryChange(cat)}
              aria-pressed={isActive}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors duration-150 enabled:active:scale-[0.96] ${
                isActive
                  ? "bg-[#5B7344] dark:bg-[#8CA86E] text-[#FAF7F2] dark:text-[#172118]"
                  : "bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[#5B7344] border border-[var(--border-subtle)]"
              }`}
            >
              {cat === "all" ? t("all") : cat}
            </button>
          );
        })}
      </div>

      <label className="flex items-center gap-2.5 cursor-pointer select-none shrink-0">
        <div className="relative">
          <input
            type="checkbox"
            checked={showDifferencesOnly}
            onChange={(e) => onToggleDifferences(e.target.checked)}
            className="sr-only peer"
          />
          <div className="w-10 h-5 rounded-full transition-colors bg-[var(--border-strong)]/60 peer-checked:bg-[#5B7344] dark:peer-checked:bg-[#8CA86E]" />
          <div className="absolute top-0.5 start-0.5 w-4 h-4 rounded-full bg-[#FAF7F2] transition-transform peer-checked:translate-x-5 rtl:peer-checked:-translate-x-5" />
        </div>
        <span className="text-xs sm:text-sm font-medium text-[var(--text-secondary)]">
          {t("differencesOnly")}
        </span>
      </label>
    </div>
  );
});

// ─────────────────────────────────────────────────────────────────────────────

const CompareTable = memo(function CompareTable({
  products,
  filteredAttributes,
  onRemove,
  onAdd,
}: {
  products: Product[];
  filteredAttributes: ProductAttribute[];
  onRemove: (id: string) => void;
  onAdd: () => void;
}) {
  const locale = useLocale();
  const t = useTranslations("compare");
  return (
    <table className="w-full bg-[var(--bg-surface)]">
      <thead>
        <tr className="bg-[var(--bg-surface-muted)] border-b border-[var(--border-subtle)]">
          <th className="sticky start-0 z-20 px-5 py-4 text-start text-xs font-semibold text-[var(--text-muted)] bg-[var(--bg-surface-muted)] border-e border-[var(--border-subtle)] w-48">
            {t("attribute")}
          </th>

          {products.map((product) => (
            <th key={product.id} className="px-5 py-4 min-w-[250px] align-top">
              <ProductCardHeader
                product={product}
                onRemove={() => onRemove(product.id)}
              />
            </th>
          ))}

          {products.length < MAX_COMPARE_PRODUCTS && (
            <th className="px-5 py-4 min-w-[240px]">
              <AddProductButton onClick={onAdd} />
            </th>
          )}
        </tr>
      </thead>

      <tbody>
        {filteredAttributes.map((attr, index) => (
          <tr
            key={attr.key}
            className={`border-t border-[var(--border-subtle)]/60 transition-colors ${
              index % 2 === 0
                ? "bg-[var(--bg-canvas)]"
                : "bg-[var(--bg-surface)]"
            } hover:bg-[var(--bg-accent-soft)]/50`}
          >
            <td className="sticky start-0 z-10 px-5 py-3.5 text-sm font-medium text-[var(--text-secondary)] border-e border-[var(--border-subtle)]/60 bg-inherit">
              {attr.label}
            </td>

            {products.map((product) => {
              const value = product.attributes.find(
                (a) => a.key === attr.key
              )?.value;
              return (
                <td key={product.id} className="px-6 py-3.5">
                  {formatValue(attr, value, locale)}
                </td>
              );
            })}

            {products.length < MAX_COMPARE_PRODUCTS && <td />}
          </tr>
        ))}

        {filteredAttributes.length === 0 && (
          <tr>
            <td
              colSpan={products.length + 2}
              className="px-6 py-12 text-center text-sm text-gray-400 dark:text-gray-500"
            >
              {t("noAttributesMatch")}
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
});

// ─────────────────────────────────────────────────────────────────────────────

const MobileProductCard = memo(function MobileProductCard({
  product,
  filteredAttributes,
  onRemove,
}: {
  product: Product;
  filteredAttributes: ProductAttribute[];
  onRemove: () => void;
}) {
  const locale = useLocale();
  return (
    <div className="bg-[var(--bg-surface)] rounded-xl border border-[var(--border-subtle)] overflow-hidden">
      <div className="p-4 border-b border-[var(--border-subtle)]">
        <ProductCardHeader product={product} onRemove={onRemove} mobile />
      </div>

      <div className="divide-y divide-[var(--border-subtle)]/60">
        {filteredAttributes.map((attr) => {
          const value = product.attributes.find(
            (a) => a.key === attr.key
          )?.value;
          return (
            <div
              key={attr.key}
              className="px-4 py-3 flex justify-between items-center gap-4"
            >
              <span className="text-sm text-[var(--text-muted)] shrink-0">
                {attr.label}
              </span>
              <span className="text-sm text-end">
                {formatValue(attr, value, locale)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
});

// ─────────────────────────────────────────────────────────────────────────────

const ProductCardHeader = memo(function ProductCardHeader({
  product,
  onRemove,
  mobile = false,
}: {
  product: Product;
  onRemove: () => void;
  mobile?: boolean;
}) {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("compare");

  return (
    <div
      className={`relative ${mobile ? "flex gap-4 items-start" : "text-center"}`}
    >
      {/* Remove button */}
      <button
        onClick={onRemove}
        className="absolute top-0 end-0 z-10 p-1.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[#B84A39] hover:border-[#B84A39]/50 transition-colors duration-150 enabled:active:scale-[0.96]"
        aria-label={t("removeProduct", { name: product.name })}
      >
        <Icon name="X" size={14} />
      </button>

      {/* Product image */}
      <div
        className={`relative shrink-0 rounded-xl overflow-hidden bg-[var(--bg-canvas)] border border-[var(--border-subtle)] ${
          mobile ? "w-24 h-24" : "w-full h-44 mx-auto mb-4"
        }`}
      >
        <SmartImage
          src={product.image || undefined}
          alt={product.name}
          fill
          className="object-contain p-3 outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10"
          sizes={mobile ? "96px" : "260px"}
        />
      </div>

      {/* Info */}
      <div className={`flex-1 ${mobile ? "" : "text-center"}`}>
        <h3 className="font-semibold text-[var(--text-primary)] text-sm leading-snug mb-2 line-clamp-2">
          {product.name}
        </h3>

        <div
          className={`flex items-center gap-2 mb-3 flex-wrap ${
            mobile ? "" : "justify-center"
          }`}
        >
          {product.price !== undefined && (
            <span className="text-base font-bold text-[#425531] dark:text-[#A3BC88] tabular-nums">
              {formatMoney(product.price, undefined, locale)}
            </span>
          )}
          {product.originalPrice !== undefined &&
            product.originalPrice > (product.price ?? 0) && (
              <span className="text-xs text-[var(--text-muted)] line-through tabular-nums">
                {formatMoney(product.originalPrice, undefined, locale)}
              </span>
            )}
        </div>

        {product.rating !== undefined && (
          <div
            className={`flex items-center gap-1 mb-3 ${
              mobile ? "" : "justify-center"
            }`}
          >
            {[1, 2, 3, 4, 5].map((star) => (
              <Icon
                key={star}
                name="Star"
                size={12}
                className={
                  star <= Math.round(product.rating!)
                    ? "text-[#C98A2E] fill-current"
                    : "text-[var(--border-strong)]"
                }
              />
            ))}
            <span className="text-xs ms-1 text-[var(--text-muted)] tabular-nums">
              {product.rating}
            </span>
          </div>
        )}

        <button
          onClick={() => router.push(productHref(product, locale) || `/${locale}/product/${product.slug}`)}
          className="w-full px-4 py-2 rounded-xl text-sm font-semibold transition-colors duration-150 bg-[#5B7344] hover:bg-[#425531] dark:bg-[#8CA86E] dark:hover:bg-[#9EB881] text-[#FAF7F2] dark:text-[#172118] enabled:active:scale-[0.96]"
        >
          {t("viewDetails")}
        </button>
      </div>
    </div>
  );
});

// ─────────────────────────────────────────────────────────────────────────────

const AddProductButton = memo(function AddProductButton({
  onClick,
}: {
  onClick: () => void;
}) {
  const t = useTranslations("compare");
  return (
    <button
      onClick={onClick}
      className="w-full h-44 rounded-xl border border-dashed border-[var(--border-strong)] hover:border-[#5B7344] dark:hover:border-[#8CA86E] flex flex-col items-center justify-center gap-3 hover:bg-[var(--bg-accent-soft)]/50 transition-colors duration-150 group enabled:active:scale-[0.96]"
      aria-label={t("addProductAria")}
    >
      <span className="w-11 h-11 rounded-full flex items-center justify-center bg-[var(--bg-canvas)] border border-[var(--border-subtle)] group-hover:border-[#5B7344] dark:group-hover:border-[#8CA86E] transition-colors">
        <Icon
          name="Plus"
          size={20}
          className="text-[var(--text-muted)] group-hover:text-[#425531] dark:group-hover:text-[#A3BC88]"
        />
      </span>
      <span className="text-xs sm:text-sm font-medium text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors">
        {t("addProductBtn")}
      </span>
    </button>
  );
});

// ─────────────────────────────────────────────────────────────────────────────

const CompareError = memo(function CompareError({
  message,
  onBack,
}: {
  message: string;
  onBack: () => void;
}) {
  const t = useTranslations("compare");
  return (
    <div
      className="min-h-screen bg-[var(--bg-canvas)] flex items-center justify-center"
      style={{ paddingTop: NAVBAR_HEIGHT }}
    >
      <div className="text-center px-4">
        <div className="w-14 h-14 rounded-full mx-auto mb-4 flex items-center justify-center bg-[#B84A39]/12 border border-[#B84A39]/25">
          <Icon name="AlertCircle" size={26} className="text-[#B84A39] dark:text-[#E59384]" />
        </div>
        <h2 className="font-heading text-lg font-bold text-[var(--text-primary)] mb-2">
          {message}
        </h2>
        <p className="text-sm text-[var(--text-muted)] mb-6">
          {t("errorHint")}
        </p>
        <button
          onClick={onBack}
          className="px-6 py-2.5 rounded-xl text-sm font-semibold bg-[#5B7344] hover:bg-[#425531] dark:bg-[#8CA86E] dark:hover:bg-[#9EB881] text-[#FAF7F2] dark:text-[#172118] transition-colors enabled:active:scale-[0.96]"
        >
          {t("browseProducts")}
        </button>
      </div>
    </div>
  );
});

// ─────────────────────────────────────────────────────────────────────────────

function ComparePageSkeleton() {
  return (
    <div
      className="min-h-screen bg-[var(--bg-canvas)]"
      style={{ paddingTop: NAVBAR_HEIGHT }}
    >
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="animate-pulse space-y-5">
          <div className="flex justify-between items-center">
            <div className="space-y-2">
              <div className="h-8 w-56 bg-[var(--bg-surface-muted)] rounded-lg" />
              <div className="h-4 w-32 bg-[var(--bg-surface-muted)] rounded" />
            </div>
            <div className="h-9 w-20 bg-[var(--bg-surface-muted)] rounded-xl" />
          </div>

          <div className="h-14 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl" />

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-5 space-y-4"
              >
                <div className="h-44 bg-[var(--bg-surface-muted)] rounded-xl" />
                <div className="h-4 bg-[var(--bg-surface-muted)] rounded w-3/4" />
                <div className="h-4 bg-[var(--bg-surface-muted)] rounded w-1/2" />
                <div className="h-9 bg-[var(--bg-surface-muted)] rounded-xl" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}