// src/config/pricing.ts
//
// ─────────────────────────────────────────────────────────────────────────────
// SINGLE SOURCE OF TRUTH for how the storefront surfaces prices relative to tax,
// driven entirely by Saleor's "Show gross prices in storefront" toggle
// (displayGrossPrices).
//
// The MAIN price (and the compare-at) is ALWAYS the GROSS / tax-included /
// final amount — the VAT is baked into it. The toggle only controls whether
// the net+VAT breakdown box is rendered:
//
//   displayGrossPrices = true  → gross main price + net/VAT breakdown shown.
//   displayGrossPrices = false → gross main price, no tax breakdown at all.
//
// All net/gross/tax AMOUNTS come from the backend (single source of Saleor tax
// math); this module only derives the trivial tax-amount difference (gross −
// net) — no rate/entered-flag arithmetic happens here.
// ─────────────────────────────────────────────────────────────────────────────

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