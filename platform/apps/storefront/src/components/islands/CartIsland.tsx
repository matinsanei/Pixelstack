import React, { useState, useEffect } from 'react';
import { ShoppingBag, X, Trash2, Plus, Minus, ArrowLeft } from 'lucide-react';
import { formatPrice } from '@/mocks/shop-data';

export interface CartItem {
  id: string;
  slug: string;
  title: string;
  image: string;
  price: number;
  quantity: number;
}

export default function CartIsland() {
  const [isOpen, setIsOpen] = useState(false);
  const [items, setItems] = useState<CartItem[]>([]);

  useEffect(() => {
    // Initial load from localStorage
    const saved = localStorage.getItem('pixelstack_cart');
    if (saved) {
      try {
        setItems(JSON.parse(saved));
      } catch (e) {}
    } else {
      // Default initial mock item for demo
      const initial: CartItem[] = [
        {
          id: 'prod-3',
          slug: 'sony-wh-1000xm5',
          title: 'هدفون بی‌سیم سونی مدل WH-1000XM5',
          image: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=400&q=80',
          price: 18400000,
          quantity: 1,
        },
      ];
      setItems(initial);
      localStorage.setItem('pixelstack_cart', JSON.stringify(initial));
    }

    // Listen for custom cart-add events from product cards
    const handleAdd = (e: any) => {
      const product = e.detail;
      setItems((prev) => {
        const existing = prev.find((item) => item.id === product.id);
        let updated: CartItem[];
        if (existing) {
          updated = prev.map((item) =>
            item.id === product.id ? { ...item, quantity: item.quantity + (product.quantity || 1) } : item
          );
        } else {
          updated = [
            ...prev,
            {
              id: product.id,
              slug: product.slug,
              title: product.title,
              image: product.image,
              price: product.price,
              quantity: product.quantity || 1,
            },
          ];
        }
        localStorage.setItem('pixelstack_cart', JSON.stringify(updated));
        return updated;
      });
      setIsOpen(true);
    };

    window.addEventListener('add-to-cart', handleAdd);
    return () => window.removeEventListener('add-to-cart', handleAdd);
  }, []);

  const updateQuantity = (id: string, delta: number) => {
    setItems((prev) => {
      const updated = prev
        .map((item) => {
          if (item.id === id) {
            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[];
      localStorage.setItem('pixelstack_cart', JSON.stringify(updated));
      return updated;
    });
  };

  const removeItem = (id: string) => {
    setItems((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      localStorage.setItem('pixelstack_cart', JSON.stringify(updated));
      return updated;
    });
  };

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <>
      {/* Trigger Button in Header */}
      <button
        onClick={() => setIsOpen(true)}
        className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 transition-all"
        aria-label="سبد خرید"
      >
        <ShoppingBag className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
        {totalCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-emerald-600 rounded-full animate-pulse shadow-sm">
            {totalCount}
          </span>
        )}
      </button>

      {/* Slide-over Drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
            onClick={() => setIsOpen(false)}
          />

          <div className="fixed inset-y-0 left-0 max-w-full flex pl-0 sm:pl-10">
            <div className="w-screen max-w-md bg-white dark:bg-slate-900 shadow-2xl flex flex-col border-r border-slate-200 dark:border-slate-800">
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-emerald-600" />
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">سبد خرید شما</h2>
                  <span className="text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-2 py-0.5 rounded-full font-medium">
                    {totalCount} کالا
                  </span>
                </div>
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Items List */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {items.length === 0 ? (
                  <div className="text-center py-16">
                    <ShoppingBag className="w-16 h-16 mx-auto text-slate-300 dark:text-slate-700 mb-4" />
                    <p className="text-slate-600 dark:text-slate-400 font-medium">سبد خرید شما خالی است</p>
                    <button
                      onClick={() => setIsOpen(false)}
                      className="mt-4 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700"
                    >
                      مشاهده محصولات
                    </button>
                  </div>
                ) : (
                  items.map((item) => (
                    <div
                      key={item.id}
                      className="flex gap-4 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/60 dark:border-slate-700/60"
                    >
                      <img src={item.image} alt={item.title} className="w-20 h-20 object-cover rounded-lg bg-white" />
                      <div className="flex-1 flex flex-col justify-between">
                        <div>
                          <a
                            href={`/product/${item.slug}`}
                            className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 hover:text-emerald-600 line-clamp-2"
                          >
                            {item.title}
                          </a>
                          <div className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
                            {formatPrice(item.price)}
                          </div>
                        </div>

                        <div className="flex items-center justify-between mt-2">
                          <div className="flex items-center gap-2 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-lg px-2 py-0.5">
                            <button
                              onClick={() => updateQuantity(item.id, 1)}
                              className="text-slate-600 dark:text-slate-200 hover:text-emerald-600 p-0.5"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-xs font-bold px-1.5">{item.quantity}</span>
                            <button
                              onClick={() => updateQuantity(item.id, -1)}
                              className="text-slate-600 dark:text-slate-200 hover:text-rose-600 p-0.5"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <button
                            onClick={() => removeItem(item.id)}
                            className="text-slate-400 hover:text-rose-500 transition-colors p-1"
                            title="حذف کالا"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Footer */}
              {items.length > 0 && (
                <div className="p-6 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-slate-600 dark:text-slate-400 text-sm font-medium">مبلغ کل خرید:</span>
                    <span className="text-lg font-black text-slate-900 dark:text-white">
                      {formatPrice(totalPrice)}
                    </span>
                  </div>
                  <div className="space-y-2">
                    <a
                      href="/checkout"
                      className="w-full flex items-center justify-center gap-2 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-lg shadow-emerald-600/20 transition-all"
                    >
                      <span>تکمیل فرایند خرید</span>
                      <ArrowLeft className="w-4 h-4" />
                    </a>
                    <a
                      href="/cart"
                      onClick={() => setIsOpen(false)}
                      className="w-full block text-center py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    >
                      مشاهده جزئیات کامل سبد
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
