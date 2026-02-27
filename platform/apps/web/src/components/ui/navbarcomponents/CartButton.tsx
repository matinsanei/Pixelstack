"use client";

import React, { memo } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/AppIcon";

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
                bg-gray-100 dark:bg-gray-900 
                hover:bg-gray-200 dark:hover:bg-gray-800 
                border border-gray-300/60 dark:border-gray-700/60
                transition-all duration-200 shadow-sm
                opacity-0 animate-fade-in
                ${cartBump ? "animate-cart-bump" : ""}`}
      aria-label="Shopping Cart"
    >
      <Icon
        name="ShoppingCart"
        size={18}
        className="text-gray-900 dark:text-gray-100"
      />
      {cartItemsCount > 0 && (
        <span className="absolute -top-1.5 -right-1.5 
                       bg-blue-600 dark:bg-blue-500 
                       text-white text-xs font-bold 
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