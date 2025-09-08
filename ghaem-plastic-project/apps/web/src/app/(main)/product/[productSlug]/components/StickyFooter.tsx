import React from 'react';
import Button from '@/components/ui/Button';

interface Product {
  price: number;
  stock: number;
}

interface StickyFooterProps {
  product: Product;
  onAddToCart: () => void;
  isLoading?: boolean;
}

const StickyFooter: React.FC<StickyFooterProps> = ({ product, onAddToCart, isLoading }) => {
  const formatPrice = (price: number) => price.toLocaleString('fa-IR');

  return (
    <div className="sm:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-3 shadow-top z-40">
      <div className="flex items-center justify-between gap-4">
        <Button
          variant="primary"
          size="lg"
          onClick={onAddToCart}
          disabled={product.stock === 0 || isLoading}
          fullWidth
          iconName="ShoppingCart"
          iconPosition="right"
        >
          {isLoading ? 'صبر کنید...' : 'افزودن به سبد'}
        </Button>
        <div className="flex flex-col items-end whitespace-nowrap">
          <span className="text-lg font-bold text-gray-900">
            {formatPrice(product.price)}
          </span>
          <span className="text-xs text-gray-500">تومان</span>
        </div>
      </div>
    </div>
  );
};

export default StickyFooter;