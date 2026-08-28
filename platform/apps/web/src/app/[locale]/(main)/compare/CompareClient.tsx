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
        <span className="font-semibold text-[#8b3cff] dark:text-[#b36af9]">
          {formatMoney(value, undefined, locale)}
        </span>
      ) : (
        <span className="text-gray-400 dark:text-gray-500 select-none">—</span>
      );

    case "boolean":
      return value ? (
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-500/10">
          <Icon name="Check" size={16} className="text-emerald-600 dark:text-emerald-400" />
        </span>
      ) : (
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-red-100 dark:bg-red-500/10">
          <Icon name="X" size={16} className="text-red-500 dark:text-red-400" />
        </span>
      );

    case "rating":
      return (
        <span className="inline-flex items-center gap-1">
          <Icon name="Star" size={14} className="text-amber-500 fill-current" />
          <span className="text-sm font-medium text-gray-900 dark:text-white">
            {value}
          </span>
        </span>
      );

    case "list":
      return (
        <span className="text-sm text-gray-600 dark:text-gray-300">
          {Array.isArray(value) ? value.join(", ") : String(value)}
        </span>
      );

    default:
      return (
        <span className="text-sm text-gray-800 dark:text-gray-200">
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
      className="min-h-screen bg-gray-50 dark:bg-[#212121] transition-colors"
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
        <div className="hidden lg:block mt-6 overflow-x-auto rounded-xl border border-gray-200 dark:border-[#3a3a3a]">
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
    <div className="flex items-center justify-between mb-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white mb-1">
          {t("title")}
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {t("subtitle", { count: productCount })}
        </p>
      </div>
      <button
        onClick={onBack}
        className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-gray-600 dark:text-gray-400 bg-white dark:bg-[#2a2a2a] border border-gray-200 dark:border-[#3a3a3a] hover:bg-gray-100 dark:hover:bg-[#383838] hover:text-gray-900 dark:hover:text-white transition-all"
        aria-label={t("goBack")}
      >
        <Icon name="ArrowLeft" size={18} />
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
    <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between bg-white dark:bg-[#2a2a2a] rounded-xl p-4 border border-gray-200 dark:border-[#3a3a3a]">
      <div
        className="flex items-center gap-2 flex-wrap"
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
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all capitalize ${
                isActive
                  ? "bg-[#8b3cff] dark:bg-[#b36af9] text-white shadow-lg shadow-[#8b3cff]/20 dark:shadow-[#b36af9]/20"
                  : "bg-gray-100 dark:bg-[#303030] text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-[#383838] hover:text-gray-900 dark:hover:text-white border border-gray-200 dark:border-[#3a3a3a]"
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
          <div className="w-10 h-5 rounded-full transition-colors bg-gray-300 dark:bg-[#3a3a3a] peer-checked:bg-[#8b3cff] dark:peer-checked:bg-[#b36af9]" />
          <div className="absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
        </div>
        <span className="text-sm text-gray-600 dark:text-gray-400">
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
    <table className="w-full bg-white dark:bg-[#2a2a2a]">
      <thead>
        <tr className="bg-gray-50 dark:bg-[#303030] border-b border-gray-200 dark:border-[#3a3a3a]">
          <th className="sticky right-0 z-20 px-6 py-4 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-500 bg-gray-50 dark:bg-[#303030] border-l border-gray-200 dark:border-[#3a3a3a] w-48">
            {t("attribute")}
          </th>

          {products.map((product) => (
            <th key={product.id} className="px-6 py-4 min-w-[260px] align-top">
              <ProductCardHeader
                product={product}
                onRemove={() => onRemove(product.id)}
              />
            </th>
          ))}

          {products.length < MAX_COMPARE_PRODUCTS && (
            <th className="px-6 py-4 min-w-[260px]">
              <AddProductButton onClick={onAdd} />
            </th>
          )}
        </tr>
      </thead>

      <tbody>
        {filteredAttributes.map((attr, index) => (
          <tr
            key={attr.key}
            className={`border-t border-gray-100 dark:border-[#2e2e2e] transition-colors ${
              index % 2 === 0
                ? "bg-white dark:bg-[#2a2a2a]"
                : "bg-gray-50 dark:bg-[#303030]"
            } hover:bg-[#8b3cff]/5 dark:hover:bg-[#b36af9]/5`}
          >
            <td className="sticky right-0 z-10 px-6 py-3.5 text-sm font-medium text-gray-600 dark:text-gray-400 border-l border-gray-200 dark:border-[#3a3a3a] bg-inherit">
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
    <div className="bg-white dark:bg-[#2a2a2a] rounded-xl border border-gray-200 dark:border-[#3a3a3a] overflow-hidden">
      <div className="p-4 border-b border-gray-100 dark:border-[#2e2e2e]">
        <ProductCardHeader product={product} onRemove={onRemove} mobile />
      </div>

      <div className="divide-y divide-gray-100 dark:divide-[#2e2e2e]">
        {filteredAttributes.map((attr) => {
          const value = product.attributes.find(
            (a) => a.key === attr.key
          )?.value;
          return (
            <div
              key={attr.key}
              className="px-4 py-3 flex justify-between items-center gap-4"
            >
              <span className="text-sm text-gray-500 dark:text-gray-400 shrink-0">
                {attr.label}
              </span>
              <span className="text-sm text-right">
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
        className="absolute top-0 left-0 z-10 p-1.5 rounded-lg bg-white dark:bg-[#303030] border border-gray-200 dark:border-[#3a3a3a] text-gray-500 hover:text-red-500 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-500/50 hover:bg-red-50 dark:hover:bg-red-500/10 transition-all"
        aria-label={t("removeProduct", { name: product.name })}
      >
        <Icon name="X" size={14} />
      </button>

      {/* Product image */}
      <div
        className={`relative shrink-0 rounded-xl overflow-hidden bg-gray-100 dark:bg-[#1a1a1a] border border-gray-200 dark:border-[#2e2e2e] ${
          mobile ? "w-24 h-24" : "w-full h-48 mx-auto mb-4"
        }`}
      >
        <SmartImage
          src={product.image || undefined}
          alt={product.name}
          fill
          className="object-contain p-3"
          sizes={mobile ? "96px" : "260px"}
        />
      </div>

      {/* Info */}
      <div className={`flex-1 ${mobile ? "" : "text-center"}`}>
        <h3 className="font-semibold text-gray-900 dark:text-white text-sm leading-snug mb-2 line-clamp-2">
          {product.name}
        </h3>

        <div
          className={`flex items-center gap-2 mb-3 flex-wrap ${
            mobile ? "" : "justify-center"
          }`}
        >
          {product.price !== undefined && (
            <span className="text-base font-bold text-[#8b3cff] dark:text-[#b36af9]">
              {formatMoney(product.price, undefined, locale)}
            </span>
          )}
          {product.originalPrice !== undefined &&
            product.originalPrice > (product.price ?? 0) && (
              <span className="text-sm text-gray-400 line-through">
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
                    ? "text-amber-400 fill-current"
                    : "text-gray-300 dark:text-gray-600"
                }
              />
            ))}
            <span className="text-xs ml-1 text-gray-500 dark:text-gray-500">
              {product.rating}
            </span>
          </div>
        )}

        <button
          onClick={() => router.push(productHref(product, locale) || `/${locale}/product/${product.slug}`)}
          className="w-full px-4 py-2 rounded-lg text-sm font-medium transition-all bg-[#8b3cff] dark:bg-[#b36af9] hover:bg-[#7a2ffc] dark:hover:bg-[#c484ff] text-white shadow-md shadow-[#8b3cff]/20 dark:shadow-[#b36af9]/20 hover:shadow-[#8b3cff]/30 dark:hover:shadow-[#b36af9]/30"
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
      className="w-full h-48 rounded-xl border-2 border-dashed border-gray-300 dark:border-[#3a3a3a] hover:border-[#8b3cff] dark:hover:border-[#b36af9] flex flex-col items-center justify-center gap-3 hover:bg-[#8b3cff]/5 dark:hover:bg-[#b36af9]/10 transition-all group"
      aria-label={t("addProductAria")}
    >
      <span className="w-12 h-12 rounded-full flex items-center justify-center bg-gray-100 dark:bg-[#303030] group-hover:bg-[#8b3cff]/10 dark:group-hover:bg-[#b36af9]/20 border border-gray-200 dark:border-[#3a3a3a] group-hover:border-[#8b3cff]/50 dark:group-hover:border-[#b36af9]/50 transition-all">
        <Icon
          name="Plus"
          size={24}
          className="text-gray-400 dark:text-gray-500 group-hover:text-[#8b3cff] dark:group-hover:text-[#b36af9]"
        />
      </span>
      <span className="text-sm text-gray-500 dark:text-gray-500 group-hover:text-[#8b3cff] dark:group-hover:text-[#b36af9] transition-colors">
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
      className="min-h-screen bg-gray-50 dark:bg-[#212121] flex items-center justify-center"
      style={{ paddingTop: NAVBAR_HEIGHT }}
    >
      <div className="text-center px-4">
        <div className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center bg-red-100 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20">
          <Icon name="AlertCircle" size={32} className="text-red-500 dark:text-red-400" />
        </div>
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
          {message}
        </h2>
        <p className="text-sm text-gray-500 dark:text-gray-500 mb-6">
          {t("errorHint")}
        </p>
        <button
          onClick={onBack}
          className="px-6 py-2.5 rounded-lg text-sm font-medium bg-[#8b3cff] dark:bg-[#b36af9] hover:bg-[#7a2ffc] dark:hover:bg-[#c484ff] text-white shadow-md shadow-[#8b3cff]/20 dark:shadow-[#b36af9]/20 transition-all"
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
      className="min-h-screen bg-gray-50 dark:bg-[#212121]"
      style={{ paddingTop: NAVBAR_HEIGHT }}
    >
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="animate-pulse space-y-6">
          <div className="flex justify-between items-center">
            <div className="space-y-2">
              <div className="h-8 w-56 bg-gray-200 dark:bg-[#2a2a2a] rounded-lg" />
              <div className="h-4 w-32 bg-gray-200 dark:bg-[#2a2a2a] rounded" />
            </div>
            <div className="h-9 w-20 bg-gray-200 dark:bg-[#2a2a2a] rounded-lg" />
          </div>

          <div className="h-14 bg-gray-200 dark:bg-[#2a2a2a] rounded-xl" />

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-gray-200 dark:bg-[#2a2a2a] rounded-xl p-6 space-y-4"
              >
                <div className="h-48 bg-gray-300 dark:bg-[#303030] rounded-xl" />
                <div className="h-4 bg-gray-300 dark:bg-[#303030] rounded w-3/4" />
                <div className="h-4 bg-gray-300 dark:bg-[#303030] rounded w-1/2" />
                <div className="h-9 bg-gray-300 dark:bg-[#303030] rounded-lg" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}