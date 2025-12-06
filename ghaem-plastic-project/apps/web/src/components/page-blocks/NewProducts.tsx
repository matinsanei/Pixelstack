import React, { memo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { ShoppingCart, Eye } from 'lucide-react'; // آیکون‌های مدرن‌تر
import { getStrapiMediaUrl } from '../../lib/strapi'; // ✅ استفاده از هلپر مرکزی

// ============================================================================
// Types
// ============================================================================

interface ProductThumbnail {
  url: string;
  alt?: string;
}

interface Pricing {
  priceRange: {
    start: {
      gross: {
        amount: number;
        currency: string;
      };
    };
  };
}

interface ProductData {
  id: string | number;
  name: string;
  slug: string;
  thumbnail?: ProductThumbnail;
  pricing?: Pricing;
}

interface NewProductsProps {
  title?: string;
  enrichedProducts?: ProductData[];
  onAddToCart?: (productId: string | number) => void;
  // این خط برای جلوگیری از ارور پراپ‌های اضافه بک‌اند
  [key: string]: unknown; 
}

// ============================================================================
// Helpers
// ============================================================================

// فرمت کننده قیمت به تومان/ریال فارسی
const formatPrice = (amount: number) => {
  return new Intl.NumberFormat('fa-IR', {
    style: 'decimal',
    // currency: currency, // در ایران معمولا سیمبول ارزی کنار عدد نمی‌گذاریم یا جدا می‌گذاریم
  }).format(amount);
};

// ============================================================================
// Sub-Component: Product Card
// ============================================================================

const ProductCard: React.FC<{ product: ProductData; onAddToCart?: (id: string | number) => void }> = ({ product, onAddToCart }) => {
  const { name, slug, thumbnail, pricing } = product;
  
  const priceObj = pricing?.priceRange?.start?.gross;
  // حل مشکل آدرس عکس با هلپر مرکزی (حتی اگه از سالوور بیاد ممکنه نسبی باشه)
  const imageUrl = thumbnail?.url ? getStrapiMediaUrl(thumbnail.url) : '/fallback.jpg';

  return (
    <Link href={`/products/${slug}`} className="h-full block group">
      <motion.article 
        className="
          h-full bg-white rounded-2xl border border-gray-100 
          overflow-hidden relative
          transition-all duration-300 ease-out
          hover:shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:border-blue-100
        "
        whileHover={{ y: -5 }}
        whileTap={{ scale: 0.98 }}
      >
        {/* --- Image Section --- */}
        <div className="relative w-full aspect-[4/5] bg-gray-50 overflow-hidden">
          <Image
            src={imageUrl}
            alt={thumbnail?.alt || name}
            className="object-cover object-center transition-transform duration-700 group-hover:scale-110"
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
          />
          
          {/* Badge: جدید */}
          <div className="absolute top-3 right-3 bg-blue-600 text-white text-[10px] font-bold px-2 py-1 rounded-full shadow-sm z-10">
            جدید
          </div>

          {/* Action Overlay (فقط در دسکتاپ هاور نمایش داده میشه) */}
          <div className="absolute inset-x-0 bottom-0 p-4 translate-y-full group-hover:translate-y-0 transition-transform duration-300 z-20 flex gap-2 justify-center pb-6 bg-gradient-to-t from-white/90 to-transparent pt-10">
            <button
              onClick={(e) => {
                e.preventDefault(); // جلوگیری از رفتن به صفحه محصول
                if (onAddToCart) onAddToCart(product.id);
              }}
              className="
                bg-gray-900 text-white p-3 rounded-full 
                hover:bg-blue-600 transition-colors shadow-lg
                flex items-center justify-center
              "
              title="افزودن به سبد خرید"
            >
              <ShoppingCart size={18} />
            </button>
            <div className="bg-white text-gray-700 border border-gray-200 p-3 rounded-full shadow-lg flex items-center justify-center">
              <Eye size={18} />
            </div>
          </div>
        </div>

        {/* --- Info Section --- */}
        <div className="p-4 flex flex-col gap-2">
          {/* Title */}
          <h3 className="text-gray-800 font-medium text-sm leading-6 line-clamp-2 min-h-[3rem] group-hover:text-blue-600 transition-colors">
            {name}
          </h3>

          {/* Price */}
          <div className="flex items-center justify-between mt-1 pt-3 border-t border-dashed border-gray-100">
            {priceObj ? (
              <div className="flex flex-col items-start">
                <span className="text-gray-400 text-[10px] font-light">قیمت:</span>
                <div className="flex items-center gap-1 text-gray-900">
                  <span className="text-lg font-bold">{formatPrice(priceObj.amount)}</span>
                  <span className="text-xs font-light text-gray-500">تومان</span>
                </div>
              </div>
            ) : (
                <span className="text-gray-400 text-xs">تماس بگیرید</span>
            )}
          </div>
        </div>
      </motion.article>
    </Link>
  );
};

// ============================================================================
// Main Component
// ============================================================================

const NewProducts: React.FC<NewProductsProps> = ({ title, enrichedProducts, onAddToCart, items, ...props }) => {
  // پشتیبانی از نام‌های مختلف دیتا (items یا enrichedProducts یا data)
  const productList = enrichedProducts || items || props.data;

  // گارد امنیتی: اگر محصولی نبود، سکشن رندر نشه
  if (!Array.isArray(productList) || productList.length === 0) {
    return null;
  }

  return (
    <section className="w-full py-16 bg-white">
      <div className="w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header Section */}
        <div className="flex items-end justify-between mb-8 pb-4 border-b border-gray-100">
          <div>
            <h2 className="text-2xl md:text-3xl font-black text-gray-900 tracking-tight mb-2 relative inline-block">
              {title || "جدیدترین محصولات"}
              {/* نقطه رنگی تزئینی */}
              <span className="absolute -top-1 -left-2 w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
            </h2>
            <p className="text-gray-500 text-sm hidden sm:block">بهترین محصولات اضافه‌شده در این هفته</p>
          </div>
          
          <Link href="/products" className="text-blue-600 text-sm font-semibold hover:text-blue-800 transition-colors flex items-center gap-1">
            مشاهده همه
            <span>&larr;</span>
          </Link>
        </div>
        
        {/* Product Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-x-4 gap-y-8 sm:gap-x-6">
          {productList.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onAddToCart={onAddToCart}
            />
          ))}
        </div>

      </div>
    </section>
  );
};

export default memo(NewProducts);