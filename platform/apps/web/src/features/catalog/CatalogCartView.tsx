'use client';

/**
 * Catalog cart page + guest checkout (catalog-mode shops only).
 * Cart lives in localStorage; totals are display-only — the server
 * re-prices from `catalog_items` on POST /api/catalog/checkout and
 * returns the ZarinPal redirect URL.
 */
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from '@/i18n/navigation';
import { useCatalogCart } from '@/features/catalog/CatalogCartContext';
import { useShop } from '@/core/providers/ShopContext';
import { currencyLabel } from '@/config/currency';
import { intlLocale } from '@/lib/format-money';

const API = process.env.NEXT_PUBLIC_API_URL || '';

export function CatalogCartView({ locale }: { locale: string }) {
  const { lines, count, subtotal, setQty, remove, clear } = useCatalogCart();
  const shop = useShop();
  const router = useRouter();
  const [form, setForm] = useState({ name: '', phone: '', address: '', note: '' });
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Locale-driven grouping (fa keeps Persian digits); label follows the shop currency.
  const loc = intlLocale(locale);
  const priceLabel = currencyLabel(locale, shop.settings.currency);

  if (!lines.length) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <p className="text-gray-500 dark:text-zinc-400">سبد شما خالی است.</p>
        <Link
          href={`/${locale}/products`}
          className="mt-4 inline-block rounded-xl bg-gray-900 px-6 py-3 text-sm font-bold text-white dark:bg-zinc-100 dark:text-gray-900"
        >
          مشاهده منو
        </Link>
      </div>
    );
  }

  const place = async () => {
    if (!form.name.trim() || !form.phone.trim()) {
      setError('نام و شماره تماس الزامی است.');
      return;
    }
    setPlacing(true);
    setError(null);
    try {
      const res = await fetch(`${API}/api/catalog/checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-pixelstack-channel': shop.channelSlug,
        },
        body: JSON.stringify({
          items: lines.map((l) => ({ slug: l.slug, quantity: l.quantity })),
          ...form,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ثبت سفارش ناموفق بود.');
      clear();
      if (data.redirectUrl) {
        window.location.href = data.redirectUrl;
      } else {
        router.push(`/${locale}/order-success?order=${encodeURIComponent(data.orderNumber || '')}`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطای ناشناخته');
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-xl font-extrabold text-gray-900 dark:text-zinc-100">سبد سفارش ({count})</h1>

      <div className="mt-4 space-y-3">
        {lines.map((l) => (
          <div
            key={l.slug}
            className="flex items-center gap-3 rounded-2xl border border-gray-200 p-3 dark:border-zinc-800"
          >
            {l.image && <img src={l.image} alt={l.name} className="h-14 w-14 rounded-xl object-cover" />}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{l.name}</p>
              <p className="text-xs text-gray-500">
                {Number(l.price || 0).toLocaleString(loc)} {priceLabel}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setQty(l.slug, l.quantity - 1)}
                className="h-7 w-7 rounded-lg border border-gray-200 font-bold dark:border-zinc-700"
              >
                −
              </button>
              <span className="w-6 text-center text-sm font-bold">{l.quantity}</span>
              <button
                onClick={() => setQty(l.slug, l.quantity + 1)}
                className="h-7 w-7 rounded-lg border border-gray-200 font-bold dark:border-zinc-700"
              >
                +
              </button>
            </div>
            <button onClick={() => remove(l.slug)} className="text-xs text-red-500">
              حذف
            </button>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-2xl border border-gray-200 p-4 dark:border-zinc-800">
        <h2 className="font-bold">مشخصات تحویل</h2>
        <div className="mt-3 grid gap-3">
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="نام و نام خانوادگی *"
            className="rounded-xl border border-gray-200 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"
          />
          <input
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="شماره تماس *"
            inputMode="tel"
            dir="ltr"
            className="rounded-xl border border-gray-200 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"
          />
          <textarea
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            placeholder="آدرس (اختیاری)"
            rows={2}
            className="rounded-xl border border-gray-200 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"
          />
          <textarea
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
            placeholder="توضیحات (اختیاری)"
            rows={2}
            className="rounded-xl border border-gray-200 bg-transparent px-3 py-2 text-sm dark:border-zinc-700"
          />
        </div>
        {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
        <div className="mt-4 flex items-center justify-between">
          <p className="font-extrabold">جمع: {subtotal.toLocaleString(loc)} {priceLabel}</p>
          <button
            onClick={place}
            disabled={placing}
            className="rounded-xl bg-gray-900 px-6 py-3 text-sm font-bold text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-gray-900"
          >
            {placing ? 'در حال اتصال به درگاه…' : 'پرداخت'}
          </button>
        </div>
        <button onClick={clear} className="mt-3 text-xs text-gray-500">
          خالی کردن سبد
        </button>
      </div>
    </div>
  );
}
