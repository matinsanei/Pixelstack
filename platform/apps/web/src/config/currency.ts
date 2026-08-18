// src/config/currency.ts
//
// ─────────────────────────────────────────────────────────────────────────────
// SINGLE SOURCE OF TRUTH for storefront currency.
//
// The backend / Saleor / database stores amounts in ONE unit (the "source"
// currency — Rial / IRR today) and the storefront DISPLAYS them in another
// ("display" currency — Toman / IRT today). All conversion + label logic is
// derived from this file, so a future change is exactly ONE edit here.
//
//   sourceCode    : ISO code amounts are STORED/charged in (never change data).
//   displayCode   : ISO code the storefront SHOWS to customers.
//   conversionRate: 1 display unit = `conversionRate` source units
//                   (1 Toman = 10 Rials → divide stored amounts by 10).
//   labels        : Human-readable display name per storefront locale.
//
// To switch the whole storefront to a different currency in the future, change
// ONLY the three values above — every price, cart, checkout, wallet, schema,
// and CMS block reads from here.
// ─────────────────────────────────────────────────────────────────────────────

export interface CurrencyConfig {
  /** ISO code amounts are stored/charged in by the backend/Saleor/DB. */
  sourceCode: string;
  /** ISO code the storefront displays to customers. */
  displayCode: string;
  /** Number of source units per single display unit (IRR→IRT = 10). */
  conversionRate: number;
  /** Locale → human-readable label (used instead of Intl symbols). */
  labels: Record<string, string>;
}

export const CURRENCY: CurrencyConfig = {
  sourceCode: "IRR",
  displayCode: "IRT",
  conversionRate: 10,
  labels: { fa: "تومان", en: "Toman" },
};

/** Resolve a locale code (e.g. "fa-IR") to a label key (e.g. "fa"). */
export function localeKey(locale?: string | null): string {
  if (!locale) return "en";
  const base = locale.split(/[-_]/)[0]?.toLowerCase() ?? "en";
  return CURRENCY.labels[base] ? base : "en";
}

/** Human-readable display label for the given locale. */
export function currencyLabel(locale?: string | null): string {
  return CURRENCY.labels[localeKey(locale)];
}

/** ISO code the storefront currently displays. */
export function getDisplayCode(): string {
  return CURRENCY.displayCode;
}

/** True when the given code is one of our local (Rial/Toman) currencies. */
export function isLocalCurrency(code: string | null | undefined): boolean {
  const cur = code?.trim().toUpperCase();
  return cur === CURRENCY.sourceCode || cur === CURRENCY.displayCode;
}

/**
 * Convert a stored amount (source currency) into display units.
 * - Amounts already in the display currency pass through unchanged.
 * - Foreign currencies pass through unchanged (callers handle them separately).
 */
export function convertAmount(
  amount: number,
  currency?: string | null,
): number {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return amount;
  const cur = currency?.trim().toUpperCase();
  if (cur === CURRENCY.sourceCode && CURRENCY.sourceCode !== CURRENCY.displayCode) {
    return amount / CURRENCY.conversionRate;
  }
  return amount;
}