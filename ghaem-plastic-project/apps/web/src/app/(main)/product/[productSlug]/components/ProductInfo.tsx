import React from 'react';
import Button from '@/components/ui/Button';

interface ProductInfoProductType {
  id: string;
  price: number;
  originalPrice?: number;
  stock: number;
}

interface ProductInfoProps {
  product: ProductInfoProductType;
  onAddToCart: (quantity: number) => void;
  onAddToWishlist: () => void;
  isInWishlist: boolean;
  isLoading: boolean;
}

const ProductInfo: React.FC<ProductInfoProps> = ({ product, onAddToCart, onAddToWishlist, isInWishlist, isLoading }) => {
  const formatPrice = (price: number) => price.toLocaleString('fa-IR');

  const discountPercent =
    product.originalPrice && product.originalPrice > product.price
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : 0;

  return (
    <div className="bg-white rounded-lg shadow-sm p-4 space-y-4">
      <div className="flex items-center justify-between text-xs text-gray-600">
        <span>قیمت برای شما</span>
        {discountPercent > 0 && (
          <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded">
            %{discountPercent}
          </span>
        )}
      </div>
      <div className="flex items-baseline justify-end gap-1 mt-1">
        {discountPercent > 0 && (
          <span className="text-red-500 line-through text-sm">
            {formatPrice(product.originalPrice!)}
          </span>
        )}
        <span className="text-gray-900 font-bold text-lg">
          {formatPrice(product.price)}
        </span>
        <span className="text-xs text-gray-600">تومان</span>
      </div>

      <Button
        variant="primary"
        size="lg"
        fullWidth
        onClick={() => onAddToCart(1)}
        disabled={product.stock === 0 || isLoading}
        iconName="ShoppingCart"
        iconPosition="right"
        className="mt-4 flex items-center justify-center py-2.5"
      >
        افزودن به سبد خرید
      </Button>

      <Button
        variant={isInWishlist ? 'secondary' : 'outline'}
        size="lg"
        fullWidth
        onClick={onAddToWishlist}
        disabled={isLoading}
        iconName={isInWishlist ? 'HeartFilled' : 'Heart'}
        iconPosition="right"
        className="mt-2 flex items-center justify-center py-2.5"
      >
        {isInWishlist ? 'حذف از علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها'}
      </Button>

      <p className="text-sm text-gray-600 mt-2 text-center">
        موجودی در انبار: {product.stock > 0 ? `${product.stock} عدد` : 'ناموجود'}
      </p>
    </div>
  );
};

export default ProductInfo;