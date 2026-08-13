// src/services/tax.util.js
//
// Shared Saleor-tax math. Used by product details, cart, and checkout so the
// net/gross/tax numbers agree on every surface. Mirrors Saleor semantics:
//   pricesEnteredWithTax=false → entered price is NET,   gross = net × (1 + rate)
//   pricesEnteredWithTax=true  → entered price is GROSS, net   = gross ÷ (1 + rate)
// When taxes are not charged (chargeTaxes=false) or no rate exists, net == gross.

export const roundMoney = (n) => Math.round(n * 100) / 100;

/**
 * Compute net/gross/tax for one line from the stored (entered) price and the
 * product's Saleor tax config.
 *
 * @param {number|string} entered  stored/entered price from the variant listing
 * @param {{ rate?: number|null, chargeTaxes?: boolean, pricesEnteredWithTax?: boolean }|null|undefined} tax
 * @returns {{ net: number, gross: number, taxAmount: number, rate: number }}
 */
export function computeLinePricing(entered, tax) {
  const rate = tax?.rate != null && tax?.chargeTaxes ? Number(tax.rate) : 0;
  const rateFactor = rate / 100;
  const pricesEnteredWithTax = !!(tax?.pricesEnteredWithTax);
  const base = Number(entered) || 0;

  let net = base;
  let gross = base;
  if (rateFactor > 0) {
    if (pricesEnteredWithTax) {
      gross = base;
      net = base / (1 + rateFactor);
    } else {
      net = base;
      gross = base * (1 + rateFactor);
    }
  }

  net = roundMoney(net);
  gross = roundMoney(gross);
  return { net, gross, taxAmount: roundMoney(gross - net), rate };
}
