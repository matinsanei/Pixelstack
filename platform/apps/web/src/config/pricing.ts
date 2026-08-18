// src/config/pricing.ts
//
// ─────────────────────────────────────────────────────────────────────────────
// SINGLE SOURCE OF TRUTH for how the storefront surfaces prices relative to tax,
// driven entirely by Saleor's "Show gross prices in storefront" toggle
// (displayGrossPrices).
//
//   displayGrossPrices = true  → the MAIN price shown is GROSS (tax included);
//                                a small VAT breakdown (net + tax) is optional.
//   displayGrossPrices = false → the MAIN price shown is NET (tax excluded) and
//                                a smaller separate VAT row appears below it
//                                (rate %, VAT amount, total incl. tax).
//
// All net/gross/tax AMOUNTS come from the backend (single source of Saleor tax
// math); this module only SELECTS which value is the main price and derives the
// trivial tax-amount difference — no rate/entered-flag arithmetic happens here.
//
// Every product / cart / checkout price display reads from these helpers, so a
// future change to the pricing policy is exactly ONE edit here — the toggle
// itself lives in Saleor's channel tax configuration and flows through the
// backend (pricing.tax.displayGrossPrices / cart tax config).
// ─────────────────────────────────────────────────────────────────────────────

/** True when the Saleor toggle is ON → gross prices are the primary display. */
export function isGrossPriceDisplay(displayGrossPrices?: boolean | null): boolean {
  // Default to gross when the flag is missing so current behaviour is preserved.
  return displayGrossPrices ?? true;
}

/** The price shown as the MAIN price, per the Saleor toggle. */
export function resolveMainPrice(
  netPrice: number | null | undefined,
  grossPrice: number | null | undefined,
  displayGrossPrices?: boolean | null,
): number {
  if (isGrossPriceDisplay(displayGrossPrices)) {
    return typeof grossPrice === "number" && Number.isFinite(grossPrice)
      ? grossPrice
      : netPrice ?? 0;
  }
  return typeof netPrice === "number" && Number.isFinite(netPrice)
    ? netPrice
    : grossPrice ?? 0;
}

/** VAT amount = gross − net, clamped to ≥ 0. */
export function resolveTaxAmount(
  netPrice: number | null | undefined,
  grossPrice: number | null | undefined,
): number {
  const net = typeof netPrice === "number" && Number.isFinite(netPrice) ? netPrice : 0;
  const gross =
    typeof grossPrice === "number" && Number.isFinite(grossPrice) ? grossPrice : 0;
  return Math.max(0, gross - net);
}
