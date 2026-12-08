import React, { useState, useEffect } from 'react';
import { ShoppingBag } from 'lucide-react';

interface CartButtonProps {
  locale: string;
}

export default function CartButton({ locale }: CartButtonProps) {
  const [itemsCount, setItemsCount] = useState(0);
  const [bump, setBump] = useState(false);

  const updateCount = () => {
    try {
      const saved = localStorage.getItem('pixelstack_cart');
      if (saved) {
        const items = JSON.parse(saved);
        const count = items.reduce((sum: number, item: any) => sum + (item.quantity || 1), 0);
        setItemsCount(count);
      }
    } catch {}
  };

  useEffect(() => {
    updateCount();
    const handleAdd = () => {
      updateCount();
      setBump(true);
      setTimeout(() => setBump(false), 300);
    };
    window.addEventListener('add-to-cart', handleAdd);
    window.addEventListener('storage', updateCount);
    return () => {
      window.removeEventListener('add-to-cart', handleAdd);
      window.removeEventListener('storage', updateCount);
    };
  }, []);

  return (
    <a
      href={`/${locale}/cart`}
      className={`relative w-[36px] h-[36px] flex items-center justify-center rounded-xl
                 bg-zinc-100 dark:bg-zinc-800
                 hover:bg-zinc-200 dark:hover:bg-zinc-700
                 border border-zinc-300/60 dark:border-zinc-600/60
                 transition-all duration-200 shadow-sm text-zinc-900 dark:text-zinc-200
                 ${bump ? 'scale-110' : ''}`}
      aria-label="Shopping Cart"
    >
      <ShoppingBag className="w-4 h-4" />
      {itemsCount > 0 && (
        <span className="absolute -top-1.5 -right-1.5 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center shadow-md border-2 border-white dark:border-zinc-950">
          {itemsCount > 99 ? '99+' : itemsCount}
        </span>
      )}
    </a>
  );
}
