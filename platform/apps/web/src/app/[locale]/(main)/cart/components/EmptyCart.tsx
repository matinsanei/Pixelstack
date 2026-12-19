"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import Image from "next/image";
import { useTranslations, useLocale } from "next-intl";
import { formatMoney, intlLocale } from "@/lib/format-money";
import api from "@/services/api";
import { useShop } from "@/core/providers/ShopContext";
import { productHref } from "@/shared/utils/product-url";
import type { Product } from "@/shared/types/filters";
import {
  EmbroideryHoopIcon,
  StitchedArrowLeftIcon,
  StitchedBagIcon,
  StitchedEmptyBagIllustration,
  StitchedGiftBoxIcon,
  StitchedHelpIcon,
  StitchedHomeIcon,
  StitchedPhoneIcon,
  StitchedPlusIcon,
  ThreadedNeedleIcon,
} from "@/shared/ui/EmbroideryIcons";

interface AtelierCategory {
  name: string;
  Icon: React.FC<{ size?: number; className?: string }>;
  path: string;
  description: string;
}

type CatalogProduct = Product & {
  seoTitle?: string | null;
  thumbnail?: string | { url?: string | null } | null;
  image?: string | null;
  media?: Array<{ url?: string | null }>;
  images?: Array<{ url?: string | null }>;
};

function getProductImageUrl(product: CatalogProduct): string | null {
  if (typeof product.thumbnail === "string" && product.thumbnail) return product.thumbnail;
  if (typeof product.thumbnail === "object" && product.thumbnail?.url) return product.thumbnail.url;
  if (product.image) return product.image;
  return product.media?.[0]?.url || product.images?.[0]?.url || null;
}

const EmptyCart: React.FC = () => {
  const t = useTranslations("cart");
  const locale = useLocale();
  const shop = useShop();

  const categories: AtelierCategory[] = [
    {
      name: "تابلوهای گلدوزی",
      Icon: EmbroideryHoopIcon,
      path: "/collection",
      description: "آثار دست‌دوز روی کتان با قاب چوبی طبیعی",
    },
    {
      name: "کیف و اکسسوری",
      Icon: StitchedBagIcon,
      path: "/collection",
      description: "دوخت‌های ظریف روی لنین و پارچه ارگانیک",
    },
    {
      name: "هدیه و یادگاری",
      Icon: StitchedGiftBoxIcon,
      path: "/custom-order",
      description: "بسته‌بندی اختصاصی با نام و تاریخ دلخواه",
    },
    {
      name: "سفارش اختصاصی",
      Icon: ThreadedNeedleIcon,
      path: "/custom-order",
      description: "طراحی و دوخت دقیقاً طبق ایده و سلیقه شما",
    },
  ];

  const [popularProducts, setPopularProducts] = useState<CatalogProduct[]>([]);

  useEffect(() => {
    let cancelled = false;
    api
      .post(
        "/api/products",
        { first: 3 },
        {
          headers: { "x-pixelstack-channel": shop.channelSlug },
        }
      )
      .then((res) => {
        if (cancelled) return;
        const list = res.data?.data?.products;
        if (Array.isArray(list)) {
          setPopularProducts(list.slice(0, 3));
        }
      })
      .catch(() => {
        /* popular products are optional when catalog is unavailable */
      });
    return () => {
      cancelled = true;
    };
  }, [shop.channelSlug]);

  const formatPrice = useCallback(
    (price: number | null | undefined, currency?: string | null) =>
      formatMoney(price, currency, intlLocale(locale), shop.settings?.currency),
    [locale, shop.settings?.currency]
  );

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:py-12">
      {/* Empty Cart Stitched Illustration */}
      <div className="text-center mb-12 sm:mb-14">
        <div className="relative w-36 h-36 mx-auto mb-6 rounded-full bg-[#F5F2DF] dark:bg-[#262f25] border border-dashed border-[#8CA86E]/60 dark:border-[#5b6258]/70 flex items-center justify-center">
          <StitchedEmptyBagIllustration
            size={112}
            className="text-[#5B7344] dark:text-[#8CA86E]"
          />
        </div>

        <h1 className="text-2xl sm:text-3xl font-semibold text-[#172118] dark:text-[#d7d7cb] mb-3 leading-[1.4]">
          {t("empty")}
        </h1>

        <p className="text-sm sm:text-base text-[#535C52] dark:text-[#d7d7cb]/75 mb-7 max-w-md mx-auto leading-[1.8]">
          {t("emptyDesc")}
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center items-stretch sm:items-center">
          <Link
            href="/products"
            className="inline-flex items-center justify-center gap-2 h-12 px-7 rounded-xl bg-[#5B7344] hover:bg-[#4a5f36] text-[#FAF7F2] text-sm font-medium transition-colors duration-200"
          >
            <span>{t("browseProducts")}</span>
            <StitchedArrowLeftIcon size={16} />
          </Link>

          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 h-12 px-7 rounded-xl bg-[#FAF7F2] dark:bg-[#262f25] hover:bg-[#F5F2DF] dark:hover:bg-[#363e33] text-[#172118] dark:text-[#d7d7cb] border border-dashed border-[#8CA86E]/70 dark:border-[#5b6258] text-sm font-medium transition-colors duration-200"
          >
            <StitchedHomeIcon size={17} />
            <span>{t("returnHome")}</span>
          </Link>
        </div>
      </div>

      {/* Stitched Divider */}
      <div className="border-t border-dashed border-[#8CA86E]/50 dark:border-[#5b6258]/60 mb-10 sm:mb-12" />

      {/* Atelier Categories */}
      <div className="mb-12 sm:mb-14">
        <h2 className="text-lg sm:text-xl font-medium text-[#172118] dark:text-[#d7d7cb] mb-6 text-center">
          دسته‌بندی‌های آتلیه سارا
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {categories.map((category) => {
            const CatIcon = category.Icon;
            return (
              <Link
                key={category.name}
                href={category.path}
                className="group p-5 bg-[#F5F2DF] dark:bg-[#262f25] border border-dashed border-[#8CA86E]/50 dark:border-[#5b6258]/60 hover:border-[#5B7344] dark:hover:border-[#8CA86E] rounded-2xl transition-colors duration-200 text-center"
              >
                <div className="w-12 h-12 mx-auto mb-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#1c261a] border border-[#172118]/10 dark:border-[#5b6258]/50 flex items-center justify-center text-[#5B7344] dark:text-[#8CA86E] transition-colors duration-200">
                  <CatIcon size={22} />
                </div>

                <h3 className="text-sm sm:text-base font-medium text-[#172118] dark:text-[#d7d7cb] mb-1.5 group-hover:text-[#5B7344] dark:group-hover:text-[#8CA86E] transition-colors">
                  {category.name}
                </h3>

                <p className="text-xs sm:text-sm text-[#535C52] dark:text-[#d7d7cb]/70 leading-[1.7]">
                  {category.description}
                </p>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Popular Products */}
      {popularProducts.length > 0 && (
        <div className="mb-12">
          <h2 className="text-lg sm:text-xl font-medium text-[#172118] dark:text-[#d7d7cb] mb-6 text-center">
            {t("popularProducts")}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {popularProducts.map((product) => {
              const href = productHref(product);
              const imageUrl = getProductImageUrl(product);
              const cardContent = (
                <>
                  <div className="aspect-square relative overflow-hidden bg-[#F4F2EC] dark:bg-[#1c261a] flex items-center justify-center">
                    {imageUrl ? (
                      <Image
                        src={imageUrl}
                        alt={product.name}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        style={{ objectFit: "cover" }}
                        className="w-full h-full group-hover:opacity-95 transition-opacity duration-200"
                      />
                    ) : (
                      <EmbroideryHoopIcon
                        size={40}
                        className="text-[#8CA86E]/60 dark:text-[#5b6258]"
                      />
                    )}
                  </div>

                  <div className="p-4">
                    <h3 className="text-sm sm:text-base font-medium text-[#172118] dark:text-[#d7d7cb] mb-2 line-clamp-2 group-hover:text-[#5B7344] dark:group-hover:text-[#8CA86E] transition-colors">
                      {product.name}
                    </h3>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-col">
                        <span className="text-base font-semibold text-[#172118] dark:text-[#d7d7cb]">
                          {formatPrice(product.grossPrice ?? product.price, product.currency)}
                        </span>

                        {(product.originalPriceGross ?? product.originalPrice ?? 0) > 0 && (
                          <span className="text-xs text-[#535C52] dark:text-[#d7d7cb]/60 line-through">
                            {formatPrice(
                              product.originalPriceGross ?? product.originalPrice,
                              product.currency
                            )}
                          </span>
                        )}
                      </div>

                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#5B7344] text-[#FAF7F2] text-xs font-medium">
                        <StitchedPlusIcon size={12} />
                        {t("add")}
                      </span>
                    </div>
                  </div>
                </>
              );

              return href ? (
                <Link
                  key={product.id}
                  href={href}
                  className="block bg-white dark:bg-[#262f25] border border-[#172118]/10 dark:border-[#5b6258]/50 rounded-2xl overflow-hidden hover:border-[#5B7344]/60 dark:hover:border-[#8CA86E]/60 transition-colors duration-200 group"
                >
                  {cardContent}
                </Link>
              ) : (
                <div
                  key={product.id}
                  className="bg-white dark:bg-[#262f25] border border-[#172118]/10 dark:border-[#5b6258]/50 rounded-2xl overflow-hidden"
                >
                  {cardContent}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Support Section */}
      <div className="bg-[#F5F2DF] dark:bg-[#262f25] border border-dashed border-[#8CA86E]/60 dark:border-[#5b6258]/70 rounded-2xl p-6 sm:p-8 text-center">
        <div className="w-12 h-12 mx-auto mb-3.5 rounded-full bg-[#FAF7F2] dark:bg-[#1c261a] border border-[#8CA86E]/40 dark:border-[#5b6258]/50 flex items-center justify-center text-[#5B7344] dark:text-[#8CA86E]">
          <StitchedHelpIcon size={24} />
        </div>

        <h3 className="text-base sm:text-lg font-medium text-[#172118] dark:text-[#d7d7cb] mb-2">
          {t("needAssistance")}
        </h3>

        <p className="text-sm text-[#535C52] dark:text-[#d7d7cb]/75 mb-5 max-w-md mx-auto leading-[1.75]">
          {t("supportDesc")}
        </p>

        <div className="flex justify-center">
          <Link
            href="/support"
            className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-xl bg-[#FAF7F2] dark:bg-[#1c261a] hover:bg-white dark:hover:bg-[#363e33] text-[#172118] dark:text-[#d7d7cb] border border-[#172118]/15 dark:border-[#5b6258] text-sm font-medium transition-colors duration-200"
          >
            <StitchedPhoneIcon size={17} />
            <span>{t("contactSupport")}</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default EmptyCart;
