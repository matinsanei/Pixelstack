// src/lib/format-money.ts
//
// Currency-aware price formatter. The currency is ALWAYS read from the data
// (the Saleor channel currency, propagated through the API) — never hardcoded,
// never defaulted. When no currency is present the amount is formatted as a
// plain locale-aware number (no fake symbol/code).

/**
 * Format an amount in the given currency, locale-aware.
 * fa-IR → Persian digits + rial symbol (﷼); en-US → "IRR 33,333".
 * With no currency → just the grouped number. Null/undefined → "".
 */
export function formatMoney(amount: number | null | undefined, currency?: string | null, locale?: string): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return '';
  const cur = currency && currency.trim() ? currency.toUpperCase() : null;
  if (!cur) {
    return new Intl.NumberFormat(locale || undefined).format(amount);
  }
  try {
    return new Intl.NumberFormat(locale || undefined, {
      style: 'currency',
      currency: cur,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    // Unknown/invalid currency code → plain number.
    return new Intl.NumberFormat(locale || undefined).format(amount);
  }
}

/** Locale-aware digit grouping without a currency symbol. */
export function formatNumber(amount: number, locale?: string): string {
  return new Intl.NumberFormat(locale || undefined).format(amount);
}
