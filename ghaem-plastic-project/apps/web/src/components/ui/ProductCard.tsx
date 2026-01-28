"use client";

import React, { useCallback } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Icon from "@/components/AppIcon";

// اینترفیس‌ها (بدون تغییر)
interface Product {
  id: string;
  name: string;
  slug?: string;
  image?: string;
  price?: number;
  originalPrice?: number;
  rating?: number;
  isAvailable?: boolean;
  stock?: number;
}

interface ProductCardProps {
  product: Product;
  onAddToCart: (quantity: number) => void;
  onToggleWishlist?: (id: string) => void;
  isInWishlist?: boolean;
}

const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onAddToCart, // ✅ ۱. پراپ onAddToCart اینجا دریافت شد
  onToggleWishlist,
  isInWishlist,
}) => {
  const router = useRouter();
  const outOfStock = product.isAvailable === false || product.stock === 0;

  // ✅ ۲. تابع افزودن به سبد خرید اضافه شد
  const handleAddToCart = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      onAddToCart(1); // همیشه یک عدد اضافه می‌کند
    },
    [onAddToCart]
  );

  // ✅ ۳. این تابع مقاوم‌سازی شد تا فقط زمانی اجرا شود که پراپ آن وجود دارد
  const handleWishlistToggle = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (onToggleWishlist) {
        onToggleWishlist(product.id);
      }
    },
    [onToggleWishlist, product.id]
  );

  const handleCardClick = useCallback(() => {
    if (product.slug) {
      router.push(`/product/${product.slug}`);
    }
  }, [router, product.slug]);

  const formatPrice = useCallback((price?: number): string => {
    if (price === undefined || price === null) return "";
    return new Intl.NumberFormat("fa-IR").format(price);
  }, []);

  const discountPercentage = useCallback((): number => {
    if (product.originalPrice && product.price && product.originalPrice > product.price) {
      return Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100);
    }
    return 0;
  }, [product.price, product.originalPrice]);

  return (
    <div
      onClick={handleCardClick}
      className="group flex flex-col h-full bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden text-right cursor-pointer transition-all duration-300 hover:shadow-lg hover:-translate-y-1 dark:bg-gray-800 dark:border-gray-700"
      role="button"
      tabIndex={0}
      aria-label={`مشاهده جزئیات ${product.name}`}
      style={{ transform: 'translateZ(0)' }}
    >
      <div className="relative w-full h-64 overflow-hidden bg-gray-50 rounded-t-2xl dark:bg-gray-700">
        <Image
          src={product.image || "/no-image.png"} // اطمینان از وجود تصویر جایگزین
          alt={product.name}
          fill
          className="object-contain object-center transition-transform duration-300 group-hover:scale-105"
          style={{ 
            backfaceVisibility: 'hidden', 
            transform: 'translateZ(0)',
            imageRendering: 'auto'
          }}
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          quality={95}
        />
        {discountPercentage() > 0 && (
          <div className="absolute top-3 left-3 z-10 bg-red-500 text-white text-xs font-bold px-3 py-1 rounded-full shadow-md">
            %{discountPercentage()}
          </div>
        )}
        
        {/* ✅ ۴. دکمه علاقه‌مندی‌ها فقط زمانی نمایش داده می‌شود که تابع آن وجود داشته باشد */}
        {onToggleWishlist && (
          <button
            onClick={handleWishlistToggle}
            className={`absolute top-3 right-3 z-10 p-2 rounded-full bg-white/70 backdrop-blur-sm shadow-md transition-all duration-300 hover:bg-white dark:bg-gray-900/70 dark:hover:bg-gray-900 opacity-0 group-hover:opacity-100 ${
              isInWishlist ? "text-red-500" : "text-gray-500 hover:text-red-500"
            }`}
            aria-label={isInWishlist ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}
          >
            <Icon name="Heart" size={20} className={isInWishlist ? "fill-current" : ""} />
          </button>
        )}

        {outOfStock && (
          <div className="absolute inset-0 bg-white/70 dark:bg-black/70 flex items-center justify-center">
            <span className="text-gray-800 dark:text-gray-100 font-semibold border border-gray-400 dark:border-gray-500 px-4 py-2 rounded-md">
              ناموجود
            </span>
          </div>
        )}
      </div>
      <div className="flex flex-col flex-grow p-4">
        <h3 className="text-sm font-bold text-gray-800 line-clamp-2 leading-relaxed h-12 group-hover:text-primary-600 transition-colors dark:text-gray-100">
          {product.name}
        </h3>
        <div className="mt-auto pt-3">
          <div className="flex items-center justify-between min-h-[4rem]">
            <div className="flex flex-col items-start">
              {product.price !== null && typeof product.price !== 'undefined' && product.price > 0 ? (
                <>
                  <span className="text-base font-extrabold text-gray-800 dark:text-gray-50">
                    {formatPrice(product.price)}
                    <span className="text-xs font-normal mr-1 text-gray-600 dark:text-gray-400">تومان</span>
                  </span>
                  {discountPercentage() > 0 && (
                    <span className="text-xs text-gray-400 line-through mt-1">
                      {formatPrice(product.originalPrice)}
                    </span>
                  )}
                </>
              ) : (
                <span className="text-sm font-semibold text-gray-500 py-2">برای قیمت تماس بگیرید</span>
              )}
            </div>
            {/* ✅ ۵. دکمه افزودن به سبد خرید اضافه شد */}
            {!outOfStock && product.price && product.price > 0 ? (
                <button
                    onClick={handleAddToCart}
                    aria-label={`افزودن ${product.name} به سبد خرید`}
                    className="p-2 rounded-full bg-primary-50 text-primary-600 transition-all duration-300 hover:bg-primary-100 hover:scale-110 opacity-0 group-hover:opacity-100 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
                >
                    <Icon name="ShoppingCart" size={20} />
                </button>
            ) : (
              product.rating && product.rating > 0 && (
                 <div className="flex items-center gap-1 text-sm text-gray-500">
                   <span className="font-semibold">{product.rating.toFixed(1)}</span>
                   <Icon name="Star" size={16} className="text-yellow-400 fill-current" />
                 </div>
               )
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default React.memo(ProductCard);