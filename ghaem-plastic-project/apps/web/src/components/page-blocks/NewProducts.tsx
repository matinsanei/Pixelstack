import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import Container from '@/components/ui/Container';
import { FiPlus } from 'react-icons/fi';

// تعریف انواع برای داده‌ها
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
  title: string;
  enrichedProducts?: ProductData[];
  onAddToCart?: (productId: string | number) => void;
}

// این هلپر را در یک فایل مشترک utils قرار دهید
const formatPrice = (amount: number, currency: string) => {
  return new Intl.NumberFormat('fa-IR', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 0,
  }).format(amount);
};

// کارت محصول با طراحی ساده و فشرده
const CompactProductCard: React.FC<{ product: ProductData; onAddToCart?: (id: string | number) => void }> = ({ product, onAddToCart }) => {
  const { name, slug, thumbnail, pricing } = product;
  const price = pricing?.priceRange?.start?.gross;

  return (
    <Link href={`/products/${slug}`}>
      <motion.div
        className="group relative bg-white rounded-lg shadow-sm overflow-hidden h-full border border-transparent hover:border-blue-500 hover:shadow-lg transition-all"
        whileHover={{ y: -4 }}
      >
        <div className="relative w-full aspect-square">
          <Image
            src={thumbnail?.url || '/path/to/fallback-image.jpg'}
            alt={thumbnail?.alt || name}
            className="object-cover"
            fill
            sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 20vw"
          />
          <button
            onClick={(e) => {
              e.preventDefault();
              if (onAddToCart) onAddToCart(product.id);
            }}
            className="absolute top-2 right-2 w-8 h-8 bg-white/80 backdrop-blur-sm rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
            aria-label={`افزودن ${name} به سبد خرید`}
          >
            <FiPlus className="text-gray-800" />
          </button>
        </div>
        <div className="p-3 text-center">
          <h4 className="text-sm font-semibold text-gray-800 truncate">{name}</h4>
          {price && (
            <p className="text-md font-bold text-blue-600 mt-1">
              {formatPrice(price.amount, price.currency)}
            </p>
          )}
        </div>
      </motion.div>
    </Link>
  );
};


const NewProducts: React.FC<NewProductsProps> = ({ title, enrichedProducts: products = [], onAddToCart }) => {
  if (!products || products.length === 0) {
    return null;
  }

  return (
    <section className="py-12">
      <Container>
        <h2 className="text-2xl font-bold text-center text-gray-800 mb-8">{title}</h2>
        
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-6">
          {products.map((product) => (
            <CompactProductCard
              key={product.id}
              product={product}
              onAddToCart={onAddToCart}
            />
          ))}
        </div>
      </Container>
    </section>
  );
};

export default React.memo(NewProducts);