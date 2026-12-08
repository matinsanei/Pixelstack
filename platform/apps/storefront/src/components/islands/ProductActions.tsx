import React, { useState } from 'react';
import { ShoppingBag, Zap, Check, Plus, Minus } from 'lucide-react';
import type { Product } from '@/mocks/shop-data';

interface ProductActionsProps {
  product: Product;
}

export default function ProductActions({ product }: ProductActionsProps) {
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const handleAddToCart = () => {
    window.dispatchEvent(
      new CustomEvent('add-to-cart', {
        detail: {
          id: product.id,
          slug: product.slug,
          title: product.title,
          price: product.price,
          image: product.image,
          quantity,
        },
      })
    );
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const handleBuyNow = () => {
    handleAddToCart();
    setTimeout(() => {
      window.location.href = '/checkout';
    }, 200);
  };

  return (
    <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
      <div className="flex items-center gap-4">
        <span className="text-sm font-bold text-slate-700 dark:text-slate-300">تعداد:</span>
        <div className="flex items-center gap-3 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5">
          <button
            onClick={() => setQuantity((q) => q + 1)}
            className="text-slate-700 dark:text-slate-200 hover:text-emerald-600 p-1"
          >
            <Plus className="w-4 h-4" />
          </button>
          <span className="text-sm font-black text-slate-900 dark:text-white min-w-[20px] text-center">
            {quantity}
          </span>
          <button
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            className="text-slate-700 dark:text-slate-200 hover:text-rose-600 p-1"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <button
          onClick={handleAddToCart}
          className={`flex-1 flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl font-bold text-sm transition-all shadow-lg ${
            added
              ? 'bg-emerald-700 text-white shadow-emerald-700/20'
              : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20'
          }`}
        >
          {added ? (
            <>
              <Check className="w-5 h-5 animate-bounce" />
              <span>به سبد خرید اضافه شد!</span>
            </>
          ) : (
            <>
              <ShoppingBag className="w-5 h-5" />
              <span>افزودن به سبد خرید</span>
            </>
          )}
        </button>

        <button
          onClick={handleBuyNow}
          className="flex items-center justify-center gap-2 py-3.5 px-6 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-white rounded-xl font-bold text-sm transition-all"
        >
          <Zap className="w-4 h-4 text-amber-400" />
          <span>خرید سریع</span>
        </button>
      </div>
    </div>
  );
}
