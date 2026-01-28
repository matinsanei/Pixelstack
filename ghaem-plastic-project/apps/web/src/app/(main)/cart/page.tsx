// app/(main)/cart/page.tsx

import React, { Suspense } from 'react';
import { cookies } from 'next/headers';
import MainHeader from '@/components/ui/Mainheader';
import Icon from '@/components/AppIcon';
import ShoppingCartClient from './ShoppingCartClient';
import { ApiError } from '@/types';

// تعریف تایپ‌های مورد نیاز برای داده‌های سبد خرید
interface CartData {
  id: string;
  lines: CartLine[];
  subtotalPrice: { gross: { amount: number } };
  shippingPrice: { gross: { amount: number } };
  discount?: { amount: number };
  totalPrice: { gross: { amount: number } };
}

interface CartLine {
  id: string;
  quantity: number;
  variant: {
    quantityAvailable: number;
    attributes: { attribute: { name: string }; values: { name: string }[] }[];
    product: {
      name: string;
      thumbnail?: { url: string };
    };
    pricing: {
      price: { gross: { amount: number } };
      priceUndiscounted: { gross: { amount: number } };
    };
  };
}

// تابع Server Component برای دریافت داده‌های اولیه سبد خرید
const fetchInitialCart = async (checkoutId: string | null) => {
  if (!checkoutId) {
    return { cart: null, error: null };
  }
  
  try {
    const response = await fetch(`${process.env.API_BASE_URL || 'http://custom-api:3000'}/api/cart`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      // ✅ ISR: Revalidate every 1 minute (60s) for cart freshness
      next: { revalidate: 60 },
    });

    if (!response.ok) {
      if (response.status === 404) {
        return { cart: null, error: null };
      }
      throw new Error('Failed to fetch cart data');
    }
    
    const data = await response.json();
    return { cart: data as CartData, error: null };
  } catch (e: unknown) {
    const error: ApiError = e instanceof Error 
      ? { message: e.message, response: undefined } 
      : { message: (e as ApiError).response?.data?.message || 'Failed to fetch cart data', response: (e as ApiError).response };
    console.error('Error fetching cart:', error.message);
    return { cart: null, error: error.message };
  }
};

// کامپوننت اصلی صفحه
export default async function ShoppingCartPage() {
  // دریافت checkoutId از کوکی‌ها
  const cookieStore = await cookies();
  const checkoutId = cookieStore.get('checkoutId')?.value || null;
                          
  const { cart, error } = await fetchInitialCart(checkoutId);

  // لودینگ کامپوننت‌های کلاینت در سمت سرور
  return (
    <div className="min-h-screen bg-background">
      <MainHeader />
      <Suspense fallback={
        <div className="flex justify-center items-center min-h-[calc(100vh-120px)]">
          <Icon name="Loader2" size={48} className="animate-spin text-primary-600" />
        </div>
      }>
        <ShoppingCartClient initialCart={cart} initialError={error} />
      </Suspense>
    </div>
  );
}

// برای SEO
export const metadata = {
  title: 'سبد خرید | فروشگاه IgniteStack',
  description: 'محصولات موجود در سبد خرید خود را مشاهده و ویرایش کنید.',
};