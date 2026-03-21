import React from "react";
import Icon from "@/components/AppIcon";
import Button from "@/components/ui/Button";

/**
 * ProductInfo
 * ----------------------------------------------------
 * Displays pricing, discount information, stock status,
 * and primary commerce actions (add to cart / wishlist)
 * for a product.
 *
 * Designed for RTL storefront environments.
 */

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

const ProductInfo: React.FC<ProductInfoProps> = ({
  product,
  onAddToCart,
  onAddToWishlist,
  isInWishlist,
  isLoading,
}) => {
  /**
   * Formats numeric price values using Persian locale.
   */
  const formatPrice = (price: number) => price.toLocaleString("fa-IR");

  /**
   * Calculates discount percentage when an original price exists
   * and is higher than the current selling price.
   */
  const discountPercent =
    product.originalPrice && product.originalPrice > product.price
      ? Math.round(
          ((product.originalPrice - product.price) / product.originalPrice) * 100
        )
      : 0;

  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5 space-y-4">
      {/* Pricing Section */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-xs text-gray-400">Final Price</span>

          {discountPercent > 0 && (
            <span className="bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
              {discountPercent}%
            </span>
          )}
        </div>

        <div className="flex items-baseline gap-2 justify-end">
          {discountPercent > 0 && product.originalPrice && (
            <span className="text-red-400 line-through text-sm">
              {formatPrice(product.originalPrice)}
            </span>
          )}

          <span className="text-2xl font-extrabold text-gray-900">
            {formatPrice(product.price)}
          </span>

          <span className="text-xs text-gray-400">Toman</span>
        </div>
      </div>

      {/* Divider */}
      <div className="h-px bg-gray-100" />

      {/* Add To Cart */}
      <Button
        variant="primary"
        size="lg"
        fullWidth
        onClick={() => onAddToCart(1)}
        disabled={product.stock === 0 || isLoading}
        loading={isLoading}
        iconName="ShoppingCart"
        iconPosition="right"
        className="!rounded-xl !py-3 !font-bold"
      >
        {product.stock === 0 ? "Out of Stock" : "Add to Cart"}
      </Button>

      {/* Wishlist Toggle */}
      <button
        onClick={onAddToWishlist}
        disabled={isLoading}
        className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition-all border ${
          isInWishlist
            ? "bg-pink-50 text-pink-600 border-pink-200"
            : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
        }`}
      >
        <Icon name="Heart" size={16} />
        <span>
          {isInWishlist ? "Remove from Wishlist" : "Add to Wishlist"}
        </span>
      </button>

      {/* Stock Status Indicator */}
      <div className="flex items-center justify-center gap-2 text-xs">
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            product.stock > 0 ? "bg-emerald-500" : "bg-red-500"
          } animate-pulse`}
        />
        <span
          className={product.stock > 0 ? "text-emerald-600" : "text-red-600"}
        >
          {product.stock > 0
            ? `${product.stock} items available`
            : "Out of stock"}
        </span>
      </div>
    </div>
  );
};

export default ProductInfo;
