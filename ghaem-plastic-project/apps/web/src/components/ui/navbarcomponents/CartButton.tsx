"use client";

import React, { memo } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import Icon from "@/components/AppIcon";

interface CartButtonProps {
  cartBump: boolean;
  cartItemsCount: number;
}

const prefersReducedMotion =
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const CartButton: React.FC<CartButtonProps> = ({ cartBump, cartItemsCount }) => {
  const router = useRouter();

  return (
    <motion.button
      onClick={() => router.push("/cart")}
      className={`relative p-2 rounded-full hover:bg-blue-100 dark:hover:bg-gray-700 transition-colors ${cartBump ? "animate-cart-bump" : ""}`}
      aria-label="سبد خرید"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={prefersReducedMotion ? { duration: 0.05 } : { duration: 0.15, ease: "easeOut" }}
      style={{ willChange: "opacity, transform" }}
    >
      <Icon
        name="ShoppingCart"
        size={20}
        className="text-blue-600 dark:text-gray-200"
      />
      {cartItemsCount > 0 && (
        <span className="absolute -top-1 -right-1 bg-blue-600 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center shadow">
          {cartItemsCount > 99 ? "99+" : cartItemsCount}
        </span>
      )}
    </motion.button>
  );
};

export default memo(CartButton);