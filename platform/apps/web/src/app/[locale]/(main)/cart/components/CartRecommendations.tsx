"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { formatMoney } from "@/lib/format-money";
import { productHref } from "@/shared/utils/product-url";
import api from "@/services/api";
import { useLocale, useTranslations } from "next-intl";
import {
  EmbroideryHoopIcon,
  StitchedArrowLeftIcon,
  StitchedSparkIcon,
  StitchedStarIcon,
} from "@/shared/ui/EmbroideryIcons";

interface RecommendedProduct {
  id: string;
  globalId?: string;
  name: string;
  slug: string;
  price: number | string;
  originalPrice?: number | string;
  currency?: string | null;
  image?: string;
  rating?: number;
  isAvailable: boolean;
}

const CartRecommendations: React.FC = () => {
  const locale = useLocale();
  const t = useTranslations("cart");
  const [products, setProducts] = useState<RecommendedProduct[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRecommendations = async () => {
      try {
        const response = await api.post("/api/products", {
          first: 8,
          sortBy: { field: "CREATED_AT", direction: "DESC" },
          filter: {},
        });

        if (response.data?.data?.products) {
          setProducts(response.data.data.products.slice(0, 8));
        }
      } catch (error) {
        console.error("Failed to fetch recommendations:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchRecommendations();
  }, []);

  const calculateDiscount = useCallback((original?: number | string, current?: number | string) => {
    const orig = Number(original);
    const curr = Number(current);
    if (!orig || !curr || orig <= curr) return 0;
    return Math.round(((orig - curr) / orig) * 100);
  }, []);

  const getImageUrl = useCallback((image?: string) => {
    if (!image || image.trim() === "") return undefined;
    if (image.startsWith("http")) return image;
    return image.startsWith("/media") ? image : `/media/${image}`;
  }, []);

  if (loading) {
    return (
      <section className="py-10 md:py-12 bg-[#FAF7F2] dark:bg-[#1c261a] transition-colors duration-300">
        <div className="container mx-auto px-4">
          <div className="animate-pulse">
            <div className="h-7 bg-[#F5F2DF] dark:bg-[#262f25] rounded-lg w-52 mb-6" />
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => (
                <div
                  key={i}
                  className="bg-[#F5F2DF] dark:bg-[#262f25] rounded-2xl h-64 md:h-80 border border-dashed border-[#8CA86E]/40 dark:border-[#5b6258]/50"
                />
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (products.length === 0) return null;

  return (
    <section className="py-10 md:py-14 bg-[#FAF7F2] dark:bg-[#1c261a] border-t border-dashed border-[#8CA86E]/50 dark:border-[#5b6258]/60 transition-colors duration-300">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 md:mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F5F2DF] dark:bg-[#262f25] border border-dashed border-[#8CA86E]/60 dark:border-[#5b6258]/60 flex items-center justify-center flex-shrink-0 text-[#5B7344] dark:text-[#8CA86E]">
              <StitchedSparkIcon size={20} />
            </div>
            <div>
              <h2 className="text-lg md:text-xl font-medium text-[#172118] dark:text-[#d7d7cb]">
                {t("youMayAlsoLike")}
              </h2>
              <p className="text-xs text-[#535C52] dark:text-[#d7d7cb]/70 mt-0.5">
                {t("recommendedForYou")}
              </p>
            </div>
          </div>
          <Link
            href="/products"
            className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-[#5B7344] dark:text-[#8CA86E] border-b border-current pb-0.5 hover:opacity-80 transition-opacity flex-shrink-0"
          >
            <span>{t("viewAll")}</span>
            <StitchedArrowLeftIcon size={15} />
          </Link>
        </div>

        {/* Products Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5">
          {products.map((product) => {
            const discount = calculateDiscount(product.originalPrice, product.price);
            const imageUrl = getImageUrl(product.image);

            return (
              <Link
                key={product.id}
                href={productHref(product, locale) || `/${locale}/product/${product.slug}`}
                className="group flex flex-col h-full bg-white dark:bg-[#262f25] rounded-2xl border border-[#172118]/10 dark:border-[#5b6258]/50 overflow-hidden hover:border-[#5B7344]/60 dark:hover:border-[#8CA86E]/60 transition-colors duration-200"
              >
                <div className="relative w-full pb-[100%] overflow-hidden bg-[#F4F2EC] dark:bg-[#1c261a] flex-shrink-0">
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt={product.name}
                      className="absolute inset-0 w-full h-full object-cover group-hover:opacity-95 transition-opacity duration-300"
                      loading="lazy"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <EmbroideryHoopIcon
                        size={38}
                        className="text-[#8CA86E]/60 dark:text-[#5b6258]"
                      />
                    </div>
                  )}

                  {discount > 0 && (
                    <div className="absolute top-2.5 start-2.5 bg-[#5B7344] text-[#FAF7F2] text-xs font-medium px-2 py-0.5 rounded-md z-10">
                      {t("off", { discount })}
                    </div>
                  )}
                </div>

                <div className="flex flex-col flex-1 p-3 md:p-4">
                  <h3 className="text-[13px] md:text-sm font-medium text-[#172118] dark:text-[#d7d7cb] line-clamp-2 mb-2 leading-snug group-hover:text-[#5B7344] dark:group-hover:text-[#8CA86E] transition-colors min-h-[36px] md:min-h-[40px]">
                    {product.name}
                  </h3>

                  <div className="flex items-center justify-between gap-1 mt-auto pt-1">
                    <div className="flex flex-col">
                      {discount > 0 && (
                        <span className="text-[11px] font-normal text-[#535C52] dark:text-[#d7d7cb]/60 line-through">
                          {formatMoney(Number(product.originalPrice), product.currency, locale)}
                        </span>
                      )}
                      <span className="text-sm md:text-[15px] font-semibold text-[#172118] dark:text-[#d7d7cb]">
                        {formatMoney(Number(product.price), product.currency, locale)}
                      </span>
                    </div>

                    {product.rating && product.rating > 0 && (
                      <div className="flex items-center gap-1 bg-[#F5F2DF] dark:bg-[#1c261a] px-2 py-0.5 rounded-md border border-[#8CA86E]/30 dark:border-[#5b6258]/50">
                        <StitchedStarIcon size={12} className="text-[#8CA86E]" />
                        <span className="text-xs font-medium text-[#172118] dark:text-[#d7d7cb]">
                          {product.rating.toFixed(1)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Mobile View All Button */}
        <div className="mt-6 sm:hidden">
          <Link
            href="/products"
            className="flex items-center justify-center gap-2 w-full h-11 bg-[#F5F2DF] dark:bg-[#262f25] text-[#172118] dark:text-[#d7d7cb] rounded-xl font-medium hover:bg-[#eae6cf] dark:hover:bg-[#363e33] transition-colors text-sm border border-dashed border-[#8CA86E]/60 dark:border-[#5b6258]/70"
          >
            <span>{t("viewAllProducts")}</span>
            <StitchedArrowLeftIcon size={15} />
          </Link>
        </div>
      </div>
    </section>
  );
};

export default CartRecommendations;
