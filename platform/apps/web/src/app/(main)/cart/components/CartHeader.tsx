// components/cart/CartHeader.jsx
"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Icon from "@/components/AppIcon";
import Button from "@/components/ui/Button";

/**
 * CartHeader Component
 *
 * Displays the cart page header including:
 * - Navigation back to product listing
 * - Cart title and item counter
 * - Clear cart action
 * - Breadcrumb navigation
 *
 * Designed for sticky positioning with scroll-based UI effects.
 */

interface CartHeaderProps {
  itemCount: number;
  onClearCart: () => void;
}

const CartHeader: React.FC<CartHeaderProps> = ({ itemCount, onClearCart }) => {
  const router = useRouter();
  const [isScrolled, setIsScrolled] = useState(false);

  /**
   * Converts numeric values into Persian digits for localized UI display.
   */
  const formatPersianNumber = useCallback((num: number) => {
    const persianDigits = "۰۱۲۳۴۵۶۷۸۹";
    return num
      .toString()
      .replace(/\d/g, (digit) => persianDigits[parseInt(digit, 10)]);
  }, []);

  /**
   * Detects page scroll to apply header shadow and border effects.
   */
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div
      className={`sticky top-16 z-30 transition-all duration-300 ${
        isScrolled ? "shadow-lg" : ""
      }`}
    >
      <div
        className={`backdrop-blur-xl bg-white/90 border-b transition-all duration-300 ${
          isScrolled ? "border-border/50" : "border-transparent"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col space-y-4">
            <div className="flex items-center justify-between">
              {/* Back to Products Button */}
              <Button
                variant="ghost"
                size="md"
                onClick={() => router.push("/products")}
                iconName="ArrowRight"
                iconPosition="right"
                className="group text-secondary-700 hover:text-primary-700 transition-all duration-300 hover:scale-105 hover:bg-primary-50/50 rounded-full px-6"
              >
                <span className="relative font-semibold">
                  <span className="inline-block transition-transform duration-300 group-hover:-translate-x-1">
                    Back to Store
                  </span>
                  <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-primary-600 transition-all duration-300 group-hover:w-full"></span>
                </span>
              </Button>

              {/* Cart Title and Item Counter */}
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-3 bg-white px-6 py-3 rounded-2xl shadow-sm transition-all duration-300 hover:shadow-md border border-primary-100">
                  <div className="relative">
                    <Icon
                      name="ShoppingCart"
                      size={28}
                      className="text-primary-600 transition-transform duration-300 hover:scale-110"
                    />

                    {itemCount > 0 && (
                      <div className="absolute -top-2 -right-2 w-5 h-5 bg-primary-600 text-white rounded-full flex items-center justify-center text-xs font-bold animate-pulse">
                        {formatPersianNumber(itemCount)}
                      </div>
                    )}
                  </div>

                  <h1 className="text-xl font-bold text-primary-700">
                    Your Shopping Cart
                  </h1>
                </div>

                {itemCount > 0 && (
                  <div className="hidden md:flex items-center gap-2 bg-gradient-to-r from-accent-50 to-primary-50 text-primary-700 px-5 py-2.5 rounded-xl text-sm font-bold shadow-sm transition-all duration-300 hover:shadow-md group">
                    <span className="text-accent-600 group-hover:scale-110 transition-transform duration-300">
                      {formatPersianNumber(itemCount)}
                    </span>
                    <span className="text-primary-700">Items in Cart</span>
                  </div>
                )}
              </div>

              {/* Clear Cart Action */}
              {itemCount > 0 && (
                <Button
                  variant="ghost"
                  size="md"
                  onClick={onClearCart}
                  iconName="Trash2"
                  iconPosition="right"
                  className="group text-error-600 hover:text-error-700 hover:bg-error-50/80 transition-all duration-300 rounded-xl px-5"
                >
                  <span className="hidden sm:inline group-hover:animate-pulse font-medium">
                    Clear Cart
                  </span>
                </Button>
              )}
            </div>

            {/* Breadcrumb Navigation */}
            <div className="flex items-center gap-3 text-sm text-secondary-600">
              <nav className="flex items-center space-x-3 space-x-reverse">
                <Link
                  href="/home-page"
                  className="flex items-center gap-1.5 text-secondary-600 hover:text-primary-600 transition-colors duration-300 group"
                >
                  <Icon
                    name="Home"
                    size={18}
                    className="transition-transform duration-300 group-hover:scale-110"
                  />
                  <span className="font-medium">Home</span>
                </Link>

                <Icon
                  name="ChevronLeft"
                  size={16}
                  className="text-secondary-400"
                />

                <span className="font-medium px-3 py-1.5 rounded-lg bg-gradient-to-r from-primary-50 to-accent-50 text-primary-700">
                  Cart
                </span>
              </nav>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CartHeader;