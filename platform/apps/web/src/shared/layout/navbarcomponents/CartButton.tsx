"use client";

import React, { memo } from "react";
import { useRouter } from "@/i18n/navigation";
import Icon from "@/shared/ui/AppIcon";

interface CartButtonProps {
  cartBump: boolean;
  cartItemsCount: number;
}

const CartButton: React.FC<CartButtonProps> = ({ cartBump, cartItemsCount }) => {
  const router = useRouter();

  return (
    <button
      onClick={() => router.push("/cart")}
      className={`relative p-2 rounded-xl 
                bg-surface dark:bg-surface 
                hover:bg-canvas dark:hover:bg-elevated 
                border border-border-subtle dark:border-border-strong
                transition-all duration-200 shadow-sm
                animate-fade-in
                ${cartBump ? "animate-cart-bump" : ""}`}
      aria-label="Shopping Cart"
    >
      <Icon
        name="ShoppingCart"
        size={18}
        className="text-text-primary dark:text-text-primary"
      />
      {cartItemsCount > 0 && (
        <span className="absolute -top-1.5 -end-1.5
                       bg-brand dark:bg-brand
                       text-brand-on text-xs font-bold
                       rounded-full w-5 h-5 
                       flex items-center justify-center 
                       shadow-md border-2 border-white dark:border-gray-950
                       animate-scale-in">
          {cartItemsCount > 99 ? "99+" : cartItemsCount}
        </span>
      )}
    </button>
  );
};

export default memo(CartButton);