// src/lib/format-money.ts
//
// Currency-aware price formatter, driven entirely by `src/config/currency.ts`.
// Amounts are stored in the SOURCE currency (e.g. IRR) and displayed in the
// DISPLAY currency (e.g. IRT / Toman) — the conversion happens here, so no
// caller ever needs to know about the source/display split.
//
// Local (Rial/Toman) amounts → grouped number + localized label
//   fa-IR -> Persian numerals with Toman   en-US -> "33,333 Toman"
// Foreign currencies (USD, EUR, ...) → standard Intl currency formatting.

import {
  CURRENCY,
  isLocalCurrency,
  convertAmount,
  currencyLabel,
} from "@/config/currency";

/**
 * Locale-driven Intl locale. Derived from the current route locale — never
 * from the shop. `fa` keeps Jalali/Persian-digit formatting (`fa-IR`);
 * everything else uses `en-US`.
 */
export function intlLocale(locale?: string | null): string {
  const base = (locale || "").split(/[-_]/)[0]?.toLowerCase();
  return base === "fa" ? "fa-IR" : "en-US";
}

/**
 * Format an amount in the given currency, locale-aware.
 * Null/undefined → "". Non-numeric → "".
 * `shopCurrency` is the per-shop display currency
 * (`shop.settings.currency`) threaded from `useShop()`/`getShopProfile()`.
 */
export function formatMoney(
  amount: number | null | undefined,
  currency?: string | null,
  locale?: string,
  shopCurrency?: string | null,
): string {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return "";

  const cur =
    currency && currency.trim() ? currency.trim().toUpperCase() : CURRENCY.sourceCode;

  if (isLocalCurrency(cur, shopCurrency)) {
    const converted = convertAmount(amount, cur, shopCurrency);
    const number = new Intl.NumberFormat(locale || undefined, {
      maximumFractionDigits: 0,
    }).format(converted);
    return `${number} ${currencyLabel(locale, shopCurrency)}`.trim();
  }

  try {
    return new Intl.NumberFormat(locale || undefined, {
      style: "currency",
      currency: cur,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    // Unknown/invalid currency code → plain grouped number.
    return new Intl.NumberFormat(locale || undefined).format(amount);
  }
}

/**
 * Locale-aware digit grouping without a currency symbol (currency-neutral —
 * for filters and ranges where no single currency applies).
 */
export function formatNumber(amount: number, locale?: string): string {
  return new Intl.NumberFormat(locale || undefined).format(amount);
}
