"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Image from "next/image";
import Icon from "@/components/AppIcon";
import { apiClient } from "@/lib/api-client";

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES — Flexible Product Comparison Data Model
// ═══════════════════════════════════════════════════════════════════════════════

interface ProductAttribute {
  key: string;
  label: string;
  value: string | number | boolean | null;
  type: "text" | "number" | "boolean" | "price" | "rating" | "list";
  category?: string; // Optional grouping category for UI filtering
}

interface Product {
  id: string;
  name: string;
  slug: string;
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

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT — Product Comparison Interface
// ═══════════════════════════════════════════════════════════════════════════════

export default function CompareClient() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [showDifferencesOnly, setShowDifferencesOnly] = useState(false);

  // ═══════════════════════════════════════════════════════════════════════════════
  // DATA FETCHING
  // Retrieves product comparison data from the API based on URL parameters
  // ═══════════════════════════════════════════════════════════════════════════════

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setLoading(true);

        const productIds = searchParams.get("products")?.split(",") || [];

        if (productIds.length === 0) {
          setError("Please select at least one product to compare.");
          setLoading(false);
          return;
        }

        const response = await apiClient<ComparisonData>(
          `/api/products/compare?ids=${productIds.join(",")}`
        );

        setProducts(response.products);
        setError(null);
      } catch (err) {
        console.error("Product comparison fetch failed:", err);
        setError("Unable to retrieve product comparison data.");
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, [searchParams]);

  // ═══════════════════════════════════════════════════════════════════════════════
  // ACTION HANDLERS
  // ═══════════════════════════════════════════════════════════════════════════════

  const handleRemoveProduct = useCallback(
    (productId: string) => {
      const currentIds = searchParams.get("products")?.split(",") || [];
      const newIds = currentIds.filter((id) => id !== productId);

      if (newIds.length === 0) {
        router.push("/products");
      } else {
        router.push(`/compare?products=${newIds.join(",")}`);
      }
    },
    [searchParams, router]
  );

  const handleAddProduct = useCallback(() => {
    // Opens a product selector modal (future enhancement)
    console.log("Add product triggered");
  }, []);

  // ═══════════════════════════════════════════════════════════════════════════════
  // CATEGORY EXTRACTION
  // Dynamically derives attribute categories from product metadata
  // ═══════════════════════════════════════════════════════════════════════════════

  const getCategories = useCallback(() => {
    const categories = new Set<string>();

    products.forEach((product) => {
      product.attributes.forEach((attr) => {
        if (attr.category) categories.add(attr.category);
      });
    });

    return ["all", ...Array.from(categories)];
  }, [products]);

  // ═══════════════════════════════════════════════════════════════════════════════
  // ATTRIBUTE FILTERING
  // Applies category filters and optional "differences only" logic
  // ═══════════════════════════════════════════════════════════════════════════════

  const getFilteredAttributes = useCallback(() => {
    if (products.length === 0) return [];

    const allAttributes = new Map<string, ProductAttribute>();

    products.forEach((product) => {
      product.attributes.forEach((attr) => {
        if (!allAttributes.has(attr.key)) {
          allAttributes.set(attr.key, attr);
        }
      });
    });

    let attributes = Array.from(allAttributes.values());

    if (selectedCategory !== "all") {
      attributes = attributes.filter(
        (attr) => attr.category === selectedCategory
      );
    }

    if (showDifferencesOnly) {
      attributes = attributes.filter((attr) => {
        const values = products.map(
          (p) => p.attributes.find((a) => a.key === attr.key)?.value
        );

        return new Set(values).size > 1;
      });
    }

    return attributes;
  }, [products, selectedCategory, showDifferencesOnly]);

  // ═══════════════════════════════════════════════════════════════════════════════
  // ATTRIBUTE VALUE FORMATTER
  // Converts raw attribute values into UI‑friendly display components
  // ═══════════════════════════════════════════════════════════════════════════════

  const formatValue = useCallback(
    (
      attr: ProductAttribute,
      value: string | number | boolean | null | string[] | undefined
    ) => {
      if (value === null || value === undefined) return "-";

      switch (attr.type) {
        case "price":
          if (typeof value === "number") {
            return `${new Intl.NumberFormat("fa-IR").format(value)} تومان`;
          }
          return "-";

        case "boolean":
          return value ? (
            <Icon name="Check" size={20} className="text-green-500" />
          ) : (
            <Icon name="X" size={20} className="text-red-500" />
          );

        case "rating":
          return (
            <div className="flex items-center gap-1">
              <Icon
                name="Star"
                size={16}
                className="text-yellow-400 fill-current"
              />
              <span>{value}</span>
            </div>
          );

        case "list":
          return Array.isArray(value) ? value.join("، ") : value;

        default:
          return value;
      }
    },
    []
  );

  // ═══════════════════════════════════════════════════════════════════════════════
  // RENDER STATES
  // ═══════════════════════════════════════════════════════════════════════════════

  if (loading) {
    return <ComparePageSkeleton />;
  }

  if (error) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <Icon
          name="AlertCircle"
          size={48}
          className="text-red-500 mx-auto mb-4"
        />

        <h2 className="text-xl font-bold text-gray-800 dark:text-gray-100 mb-2">
          {error}
        </h2>

        <button
          onClick={() => router.push("/products")}
          className="mt-4 px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
        >
          Browse Products
        </button>
      </div>
    );
  }

  const categories = getCategories();
  const filteredAttributes = getFilteredAttributes();

  return (
    <div className="container mx-auto px-4 py-8">
      {/* HEADER */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-gray-50 mb-2">
              Product Comparison
            </h1>

            <p className="text-gray-600 dark:text-gray-400">
              Comparing {products.length} products
            </p>
          </div>

          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100 transition-colors"
          >
            <Icon name="ArrowRight" size={20} />
            <span className="hidden sm:inline">Back</span>
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-2 flex-wrap">
            {categories.map((category) => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  selectedCategory === category
                    ? "bg-primary-600 text-white"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600"
                }`}
              >
                {category === "all" ? "All" : category}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showDifferencesOnly}
              onChange={(e) => setShowDifferencesOnly(e.target.checked)}
              className="w-4 h-4 text-primary-600 rounded focus:ring-primary-500"
            />

            <span className="text-sm text-gray-700 dark:text-gray-300">
              Show differences only
            </span>
          </label>
        </div>
      </div>

      {/* DESKTOP COMPARISON TABLE */}
      <div className="hidden lg:block overflow-x-auto">
        <table className="w-full bg-white dark:bg-gray-800 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700">
          <thead>
            <tr className="bg-gray-50 dark:bg-gray-700">
              <th className="sticky right-0 z-10 bg-gray-50 dark:bg-gray-700 px-6 py-4 text-right text-sm font-bold text-gray-900 dark:text-gray-50 border-l border-gray-200 dark:border-gray-600">
                Attribute
              </th>

              {products.map((product) => (
                <th key={product.id} className="px-6 py-4 min-w-[280px]">
                  <ProductHeader
                    product={product}
                    onRemove={() => handleRemoveProduct(product.id)}
                  />
                </th>
              ))}

              {products.length < 4 && (
                <th className="px-6 py-4 min-w-[280px]">
                  <button
                    onClick={handleAddProduct}
                    className="w-full h-full min-h-[200px] border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl flex flex-col items-center justify-center gap-2 hover:border-primary-500 hover:bg-primary-50 dark:hover:bg-gray-700 transition-all"
                  >
                    <Icon name="Plus" size={32} className="text-gray-400" />
                    <span className="text-sm text-gray-600 dark:text-gray-400">
                      Add Product
                    </span>
                  </button>
                </th>
              )}
            </tr>
          </thead>

          <tbody>
            {filteredAttributes.map((attr, index) => (
              <tr
                key={attr.key}
                className={`border-t border-gray-200 dark:border-gray-700 ${
                  index % 2 === 0
                    ? "bg-white dark:bg-gray-800"
                    : "bg-gray-50 dark:bg-gray-750"
                }`}
              >
                <td className="sticky right-0 z-10 px-6 py-4 text-sm font-medium text-gray-900 dark:text-gray-50 border-l border-gray-200 dark:border-gray-600 bg-inherit">
                  {attr.label}
                </td>

                {products.map((product) => {
                  const value = product.attributes.find(
                    (a) => a.key === attr.key
                  )?.value;

                  return (
                    <td
                      key={product.id}
                      className="px-6 py-4 text-sm text-gray-700 dark:text-gray-300"
                    >
                      {formatValue(attr, value)}
                    </td>
                  );
                })}

                {products.length < 4 && <td />}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* MOBILE VIEW */}
      <div className="lg:hidden space-y-6">
        {products.map((product) => (
          <div
            key={product.id}
            className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden"
          >
            <ProductHeader
              product={product}
              onRemove={() => handleRemoveProduct(product.id)}
              mobile
            />

            <div className="divide-y divide-gray-200 dark:divide-gray-700">
              {filteredAttributes.map((attr) => {
                const value = product.attributes.find(
                  (a) => a.key === attr.key
                )?.value;

                return (
                  <div
                    key={attr.key}
                    className="px-4 py-3 flex justify-between items-center"
                  >
                    <span className="text-sm font-medium text-gray-600 dark:text-gray-400">
                      {attr.label}
                    </span>

                    <span className="text-sm text-gray-900 dark:text-gray-50">
                      {formatValue(attr, value)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// PRODUCT HEADER COMPONENT
// Displays product preview inside comparison layout
// ═══════════════════════════════════════════════════════════════════════════════

interface ProductHeaderProps {
  product: Product;
  onRemove: () => void;
  mobile?: boolean;
}

function ProductHeader({ product, onRemove, mobile }: ProductHeaderProps) {
  const router = useRouter();

  return (
    <div className={`relative ${mobile ? "p-4" : ""}`}>
      <button
        onClick={onRemove}
        className="absolute top-2 left-2 z-10 p-1.5 bg-white dark:bg-gray-700 rounded-lg shadow-md hover:bg-red-50 dark:hover:bg-red-900 text-gray-600 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400 transition-colors"
        aria-label="Remove product"
      >
        <Icon name="X" size={16} />
      </button>

      <div className="relative w-full aspect-square mb-4 bg-gray-50 dark:bg-gray-700 rounded-lg overflow-hidden">
        <Image
          src={product.image || "/no-image.png"}
          alt={product.name}
          fill
          className="object-contain p-4"
          sizes="280px"
        />
      </div>

      <div className="text-center">
        <h3 className="font-bold text-gray-900 dark:text-gray-50 mb-2 line-clamp-2">
          {product.name}
        </h3>

        {product.price && (
          <div className="mb-3">
            <span className="text-lg font-bold text-primary-600 dark:text-primary-400">
              {new Intl.NumberFormat("fa-IR").format(product.price)}
            </span>

            <span className="text-xs text-gray-600 dark:text-gray-400 mr-1">
              تومان
            </span>
          </div>
        )}

        {product.rating && (
          <div className="flex items-center justify-center gap-1 mb-3">
            <Icon
              name="Star"
              size={16}
              className="text-yellow-400 fill-current"
            />

            <span className="text-sm text-gray-600 dark:text-gray-400">
              {product.rating}
            </span>
          </div>
        )}

        <button
          onClick={() => router.push(`/product/${product.slug}`)}
          className="w-full px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors text-sm font-medium"
        >
          View Details
        </button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SKELETON LOADER — Loading State for Comparison Page
// ═══════════════════════════════════════════════════════════════════════════════

function ComparePageSkeleton() {
  return (
    <div className="container mx-auto px-4 py-8">
      <div className="animate-pulse">
        <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-48 mb-8" />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="bg-white dark:bg-gray-800 rounded-xl p-6 h-96"
            >
              <div className="h-48 bg-gray-200 dark:bg-gray-700 rounded mb-4" />

              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4 mb-2" />

              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}