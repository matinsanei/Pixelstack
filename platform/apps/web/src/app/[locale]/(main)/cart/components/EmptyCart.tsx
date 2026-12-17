"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import Icon from "@/shared/ui/AppIcon";
import Button from "@/shared/ui/Button";
import Image from "next/image";
import { useTranslations, useLocale } from "next-intl";
import { formatMoney, intlLocale } from "@/lib/format-money";
import api from "@/services/api";
import { useShop } from "@/core/providers/ShopContext";
import { productHref } from "@/shared/utils/product-url";
import type { Product } from "@/shared/types/filters";

interface Category {
  name: string;
  icon: string;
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
  const router = useRouter();
  const t = useTranslations('cart');
  const locale = useLocale();
  const shop = useShop();

  const categories: Category[] = [
    { name: "Plastic Containers", icon: "Package", path: "/products", description: "Food storage and meal containers" },
    { name: "Bags & Packaging", icon: "ShoppingBag", path: "/products", description: "Shopping bags and packaging materials" },
    { name: "Bottles & Jars", icon: "Bottle", path: "/products", description: "Water bottles and liquid containers" },
    { name: "Household Items", icon: "Home", path: "/products", description: "Kitchen tools and household utilities" },
  ];

  const [popularProducts, setPopularProducts] = useState<CatalogProduct[]>([]);

  useEffect(() => {
    let cancelled = false;
    api
      // Bind the request to the active storefront: without this header the API
      // resolves the default channel and can return another shop's catalog.
      .post("/api/products", { first: 3 }, {
        headers: { "x-pixelstack-channel": shop.channelSlug },
      })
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

  // Live catalog results: format with the product's own gross amount and
  // currency, the same presentation the storefront ProductCard uses.
  const formatPrice = useCallback(
    (price: number | null | undefined, currency?: string | null) =>
      formatMoney(price, currency, intlLocale(locale), shop.settings?.currency),
    [locale, shop.settings?.currency],
  );

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Empty Cart Illustration */}
      <div className="text-center mb-8">
        <div className="w-32 h-32 mx-auto mb-6 bg-secondary-100 rounded-full flex items-center justify-center">
          <Icon name="ShoppingCart" size={64} className="text-secondary-400" />
        </div>

        <h1 className="text-2xl font-bold text-text-primary mb-2">
          {t('empty')}
        </h1>

        <p className="text-secondary-600 mb-6 max-w-md mx-auto">
          {t('emptyDesc')}
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button
            variant="primary"
            size="lg"
            onClick={() => router.push("/products")}
            iconName="ArrowRight"
            iconPosition="right"
          >
            {t('browseProducts')}
          </Button>

          <Button
            variant="outline"
            size="lg"
            onClick={() => router.push("/")}
            iconName="Home"
            iconPosition="right"
          >
            {t('returnHome')}
          </Button>
        </div>
      </div>

      {/* Product Categories */}
      <div className="mb-12">
        <h2 className="text-xl font-semibold text-text-primary mb-6 text-center">
          {t('categories')}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {categories.map((category, index) => (
            <Link
              key={index}
              href={category.path}
              className="p-6 bg-surface border border-border rounded-lg hover:shadow-elevation-2 hover:border-primary-200 transition-all duration-200 text-center group"
            >
              <div className="w-12 h-12 mx-auto mb-3 bg-primary-50 rounded-lg flex items-center justify-center group-hover:bg-primary-100 transition-colors duration-200">
                <Icon
                  name={category.icon}
                  size={24}
                  className="text-primary-600"
                />
              </div>

              <h3 className="font-medium text-text-primary mb-1 group-hover:text-primary-700 transition-colors duration-200">
                {category.name}
              </h3>

              <p className="text-sm text-secondary-600">
                {category.description}
              </p>
            </Link>
          ))}
        </div>
      </div>

      {/* Popular Products */}
      {popularProducts.length > 0 && (
        <div className="mb-8">
          <h2 className="text-xl font-semibold text-text-primary mb-6 text-center">
            {t('popularProducts')}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {popularProducts.map((product) => {
              const href = productHref(product);
              const imageUrl = getProductImageUrl(product);
              const cardContent = (
                <>
                  <div className="aspect-[1/1] relative overflow-hidden bg-secondary-50 flex items-center justify-center">
                    {imageUrl ? (
                      <Image
                        src={imageUrl}
                        alt={product.name}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        style={{ objectFit: "cover" }}
                        className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <Icon name="Package" size={40} className="text-secondary-300" />
                    )}
                  </div>

                  <div className="p-4">
                    <h3 className="font-medium text-text-primary mb-2 line-clamp-2 group-hover:text-primary-700 transition-colors duration-200">
                      {product.name}
                    </h3>

                    <div className="flex items-center justify-between">
                      <div className="flex flex-col">
                        <span className="text-lg font-semibold text-primary-700">
                          {formatPrice(product.grossPrice ?? product.price, product.currency)}
                        </span>

                        {((product.originalPriceGross ?? product.originalPrice) ?? 0) > 0 && (
                          <span className="text-sm text-secondary-500 line-through">
                            {formatPrice(product.originalPriceGross ?? product.originalPrice, product.currency)}
                          </span>
                        )}
                      </div>

                      <Button
                        variant="primary"
                        size="sm"
                        iconName="Plus"
                        className="opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                      >
                        {t('add')}
                      </Button>
                    </div>
                  </div>
                </>
              );

              return href ? (
                <Link
                  key={product.id}
                  href={href}
                  className="block bg-surface border border-border rounded-lg overflow-hidden hover:shadow-elevation-2 transition-all duration-200 group"
                >
                  {cardContent}
                </Link>
              ) : (
                <div
                  key={product.id}
                  className="bg-surface border border-border rounded-lg overflow-hidden"
                >
                  {cardContent}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Support Section */}
      <div className="bg-secondary-50 rounded-lg p-6 text-center">
        <Icon
          name="HelpCircle"
          size={32}
          className="text-secondary-500 mx-auto mb-3"
        />

        <h3 className="font-medium text-text-primary mb-2">
          {t('needAssistance')}
        </h3>

        <p className="text-secondary-600 mb-4">
          {t('supportDesc')}
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button
            variant="outline"
            size="md"
            iconName="Phone"
            iconPosition="right"
            onClick={() => router.push('/support')}
          >
            {t('contactSupport')}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default EmptyCart;
