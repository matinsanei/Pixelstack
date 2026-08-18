// src/lib/format-money.ts
//
// Currency-aware price formatter, driven entirely by `src/config/currency.ts`.
// Amounts are stored in the SOURCE currency (e.g. IRR) and displayed in the
// DISPLAY currency (e.g. IRT / Toman) — the conversion happens here, so no
// caller ever needs to know about the source/display split.
//
// Local (Rial/Toman) amounts → grouped number + localized label
//   fa-IR → "۳۳٬۳۳۳ تومان"   en-US → "33,333 Toman"
// Foreign currencies (USD, EUR, ...) → standard Intl currency formatting.

import {
  CURRENCY,
  isLocalCurrency,
  convertAmount,
  currencyLabel,
} from "@/config/currency";

/**
 * Format an amount in the given currency, locale-aware.
 * Null/undefined → "". Non-numeric → "".
 */
export function formatMoney(
  amount: number | null | undefined,
  currency?: string | null,
  locale?: string,
): string {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return "";

  const cur =
    currency && currency.trim() ? currency.trim().toUpperCase() : CURRENCY.sourceCode;

  if (isLocalCurrency(cur)) {
    const converted = convertAmount(amount, cur);
    const number = new Intl.NumberFormat(locale || undefined, {
      maximumFractionDigits: 0,
    }).format(converted);
    return `${number} ${currencyLabel(locale)}`.trim();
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