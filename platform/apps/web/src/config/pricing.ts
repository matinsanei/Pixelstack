// src/config/pricing.ts
//
// ─────────────────────────────────────────────────────────────────────────────
// SINGLE SOURCE OF TRUTH for how the storefront surfaces prices relative to tax,
// driven entirely by Saleor's "Show gross prices in storefront" toggle
// (displayGrossPrices).
//
//   displayGrossPrices = true  → the MAIN price shown is GROSS (tax included);
//                                no separate tax breakdown is rendered.
//   displayGrossPrices = false → the MAIN price shown is NET (tax excluded) and
//                                a smaller separate VAT row appears below it
//                                (rate %, VAT amount, total incl. tax).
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

/**
 * Scale a gross-only value (e.g. the undiscounted original price) into the same
 * tax mode as the main price. In gross mode it passes through unchanged; in net
 * mode it is scaled by the net/gross ratio so the discount percentage is exact.
 */
export function resolveScaledPrice(
  grossValue: number | null | undefined,
  netPrice: number | null | undefined,
  grossPrice: number | null | undefined,
  displayGrossPrices?: boolean | null,
): number {
  const value = typeof grossValue === "number" ? grossValue : 0;
  if (isGrossPriceDisplay(displayGrossPrices)) return value;
  const gross = typeof grossPrice === "number" ? grossPrice : 0;
  const net = typeof netPrice === "number" ? netPrice : 0;
  if (gross > 0 && net > 0) return Math.round(value * (net / gross));
  return value;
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

/** The separate VAT row is shown ONLY when the toggle is OFF (net display). */
export function isSeparateTaxShown(displayGrossPrices?: boolean | null): boolean {
  return !isGrossPriceDisplay(displayGrossPrices);
}
