'use client';

/**
 * Catalog showcase components (catalog-mode shops): no prices-as-commerce,
 * no add-to-cart — items link to their detail page. Prices render only when
 * the seller set one (menu-style display).
 */
import React from 'react';
import Link from 'next/link';
import { useCatalogCart } from './CatalogCartContext';
import { intlLocale } from '@/lib/format-money';
import { currencyLabel } from '@/config/currency';
import type { CatalogItem } from './catalog.api.service';

export function formatCatalogPrice(item: CatalogItem, locale?: string, shopCurrency?: string | null): string | null {
  if (item.price === null || item.price === undefined || item.price === '') return null;
  const n = Number(item.price);
  const loc = intlLocale(locale);
  const amount = Number.isFinite(n) ? n.toLocaleString(loc) : String(item.price);
  const code = (shopCurrency || item.currency || 'IRT').toUpperCase();
  const label = code === 'IRT' ? currencyLabel(locale, shopCurrency) : code;
  return `${amount} ${label}`;
}

export function CatalogCard({ item, locale }: { item: CatalogItem; locale: string }) {
  const price = formatCatalogPrice(item, locale);
  // Same two-segment shape as the commerce route (/product/[id]/[slug]) so
  // no new routes are needed; the detail page branches on shop mode.
  return (
    <Link
      href={`/${locale}/product/${encodeURIComponent(item.id)}/${encodeURIComponent(item.slug)}`}
      className="group block overflow-hidden rounded-2xl border border-gray-200 bg-white transition-shadow hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="aspect-square w-full overflow-hidden bg-gray-100 dark:bg-zinc-800">
        {item.image ? (
          // Plain img: catalog images are seller-provided URLs (MinIO or
          // external) — skip the optimizer config surface for v1.
          <img
            src={item.image}
            alt={item.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-gray-400">
            {item.name.slice(0, 1)}
          </div>
        )}
      </div>
      <div className="p-4">
        <h3 className="truncate text-sm font-bold text-gray-900 dark:text-zinc-100">
          {item.name}
        </h3>
        {item.category && (
          <p className="mt-1 text-xs text-gray-500 dark:text-zinc-400">{item.category}</p>
        )}
        {price && (
          <p className="mt-2 text-sm font-extrabold text-gray-900 dark:text-zinc-100">{price}</p>
        )}
      </div>
    </Link>
  );
}

export function CatalogGrid({
  items,
  locale,
}: {
  items: CatalogItem[];
  locale: string;
}) {
  if (!items.length) {
    return (
      <div className="py-20 text-center text-gray-500 dark:text-zinc-400">
        موردی یافت نشد.
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
      {items.map((item) => (
        <CatalogCard key={item.id} item={item} locale={locale} />
      ))}
    </div>
  );
}

export function CatalogDetail({
  item,
  brandName,
}: {
  item: CatalogItem;
  brandName?: string;
}) {
  const price = formatCatalogPrice(item);
  const [active, setActive] = React.useState(0);
  const [added, setAdded] = React.useState(false);
  const images = item.images.length ? item.images : item.image ? [item.image] : [];
  const { add } = useCatalogCart();
  const priced = item.price !== null && item.price !== undefined && item.price !== '';
  return (
    <div className="grid gap-8 md:grid-cols-2">
      <div>
        <div className="aspect-square w-full overflow-hidden rounded-2xl bg-gray-100 dark:bg-zinc-800">
          {images[active] && (
            <img src={images[active]} alt={item.name} className="h-full w-full object-cover" />
          )}
        </div>
        {images.length > 1 && (
          <div className="mt-3 flex gap-2 overflow-x-auto">
            {images.map((src, i) => (
              <button
                key={i}
                onClick={() => setActive(i)}
                className={`h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 ${
                  i === active ? 'border-gray-900 dark:border-zinc-100' : 'border-transparent'
                }`}
              >
                <img src={src} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>
      <div>
        {brandName && (
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-zinc-400">
            {brandName}
          </p>
        )}
        <h1 className="mt-2 text-2xl font-extrabold text-gray-900 dark:text-zinc-100">
          {item.name}
        </h1>
        {price && <p className="mt-3 text-xl font-extrabold">{price}</p>}
        {item.description && (
          <p className="mt-4 whitespace-pre-line text-sm leading-7 text-gray-600 dark:text-zinc-300">
            {item.description}
          </p>
        )}
        {priced ? (
          <button
            onClick={() => {
              add(
                {
                  slug: item.slug,
                  name: item.name,
                  price: Number(item.price) || 0,
                  image: item.image,
                },
                1,
              );
              setAdded(true);
              setTimeout(() => setAdded(false), 1500);
            }}
            className="mt-6 w-full rounded-xl bg-gray-900 px-6 py-3 text-sm font-bold text-white dark:bg-zinc-100 dark:text-gray-900"
          >
            {added ? 'به سبد اضافه شد ✓' : 'افزودن به سبد'}
          </button>
        ) : (
          <p className="mt-6 text-sm text-gray-500 dark:text-zinc-400">
            برای سفارش تماس بگیرید.
          </p>
        )}
      </div>
    </div>
  );
}
