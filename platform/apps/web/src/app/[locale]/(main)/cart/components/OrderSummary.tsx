// components/cart/OrderSummary.tsx
"use client";

import React, { useState, useCallback, useMemo, ChangeEvent } from "react";
import clsx from "clsx";
import Icon from "@/shared/ui/AppIcon";
import Input from "@/shared/ui/Input";
import { formatMoney } from "@/lib/format-money";
import { useTranslations } from "next-intl";

/**
 * Order Summary Component
 * Displays pricing breakdown, promo code handling, and checkout action.
 */

interface OrderSummaryProps {
  subtotal: number;
  shipping: number;
  tax: number;
  discount: number;
  total: number;
  /** Saleor "Show gross prices in storefront" toggle — when ON the tax row is hidden. */
  displayGrossPrices?: boolean;
  onApplyPromoCode: (
    code: string
  ) => Promise<{ success: boolean; message?: string; discountPercent?: number }>;
  onProceedToCheckout: () => void;
  isLoading: boolean;
}

interface SummaryItem {
  label: string;
  value: number;
  className: string;
  note?: string | null;
}

const OrderSummary: React.FC<OrderSummaryProps> = ({
  subtotal,
  shipping,
  tax,
  discount,
  total,
  displayGrossPrices = true,
  onApplyPromoCode,
  onProceedToCheckout,
  isLoading,
}) => {
  const [promoCode, setPromoCode] = useState<string>("");
  const [promoLoading, setPromoLoading] = useState<boolean>(false);
  const [promoError, setPromoError] = useState<string>("");
  const [promoSuccess, setPromoSuccess] = useState<string>("");
  const t = useTranslations("cart");

  const formatPrice = useCallback((price: number) => {
    return formatMoney(price, undefined, "en-US");
  }, []);

  const handleApplyPromoCode = useCallback(async () => {
    if (!promoCode.trim()) {
      setPromoError(t("pleaseEnterDiscountCode"));
      return;
    }

    setPromoLoading(true);
    setPromoError("");
    setPromoSuccess("");

    try {
      const result = await onApplyPromoCode(promoCode);

      if (result.success) {
        setPromoSuccess(
          t("discountApplied", { percent: result.discountPercent || 0 })
        );
        setPromoCode("");
      } else {
        setPromoError(result.message || t("invalidDiscountCode"));
      }
    } catch {
      setPromoError(t("failedApplyDiscount"));
    } finally {
      setPromoLoading(false);
    }
  }, [promoCode, onApplyPromoCode]);

  const summaryItems = useMemo<SummaryItem[]>(() => {
    const items: SummaryItem[] = [
      {
        label: t("subtotal"),
        value: subtotal,
        className: "text-text-primary",
      },
      {
        label: t("shipping"),
        value: shipping,
        className: "text-text-primary",
        note: shipping === 0 ? t("free") : null,
      },
    ];

    // VAT row is shown ONLY when the toggle is OFF (net display).
    if (!displayGrossPrices) {
      items.push({
        label: t("tax"),
        value: tax,
        className: "text-text-primary",
      });
    }

    if (discount > 0) {
      items.push({
        label: t("discount"),
        value: -discount,
        className: "text-success-600",
      });
    }

    return items;
  }, [subtotal, shipping, tax, discount, displayGrossPrices]);

  return (
    <div className="bg-white/80 backdrop-blur-md border border-border/50 rounded-xl shadow-lg sticky top-24 transform transition-transform duration-300 hover:-translate-y-1">
      <div className="p-6">
        <h2 className="text-xl font-bold text-primary-700 mb-6 flex items-center gap-2">
          <Icon name="Receipt" size={24} className="text-primary-600" />
          {t("orderSummary")}
        </h2>

        <div className="space-y-4 mb-8">
          {summaryItems.map((item) => (
            <div
              key={item.label}
              className="flex justify-between items-center p-3 rounded-lg bg-secondary-50/50 hover:bg-secondary-50 transition-colors duration-200"
            >
              <span className="text-secondary-700">{item.label}</span>

              <div className="flex items-center gap-2">
                <span className={clsx("font-medium", item.className)}>
                  {formatPrice(Math.abs(item.value))}
                </span>

                {item.note && (
                  <span className="text-xs text-success-600 bg-success-50 px-2 py-0.5 rounded-full">
                    {item.note}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="mb-8">
          <div className="bg-gradient-to-r from-secondary-50 to-secondary-100 rounded-xl p-4">
            <h3 className="text-sm font-semibold text-text-primary mb-3 flex items-center gap-2">
              <Icon name="Ticket" size={16} className="text-primary-600" />
              {t("discountCode")}
            </h3>

            <div className="flex gap-2">
              <Input
                type="text"
                placeholder={t("enterDiscountCode")}
                value={promoCode}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  setPromoCode(e.target.value)
                }
                className="flex-1"
                disabled={promoLoading}
              />

              <button
                onClick={handleApplyPromoCode}
                disabled={!promoCode.trim() || promoLoading}
                className={clsx(
                  "px-4 py-2 rounded-lg font-medium transition-all duration-200",
                  "disabled:opacity-50 disabled:cursor-not-allowed",
                  promoLoading
                    ? "bg-secondary-100 text-secondary-500"
                    : "bg-primary-600 text-white hover:bg-primary-700"
                )}
              >
                {promoLoading ? (
                  <Icon name="Loader2" size={16} className="animate-spin" />
                ) : (
                  t("apply")
                )}
              </button>
            </div>

            {promoError && (
              <div className="mt-2 text-sm text-error-600 flex items-center gap-2 animate-shake">
                <Icon name="AlertCircle" size={16} />
                {promoError}
              </div>
            )}

            {promoSuccess && (
              <div className="mt-2 text-sm text-success-600 flex items-center gap-2 animate-slideDown">
                <Icon name="CheckCircle" size={16} />
                {promoSuccess}
              </div>
            )}
          </div>
        </div>

        <div className="relative mb-8">
          <div className="absolute inset-0 bg-gradient-to-r from-primary-200 via-accent-200 to-primary-200 rounded-xl opacity-30 blur"></div>

          <div className="relative bg-white rounded-xl p-4">
            <div className="flex justify-between items-center">
              <span className="text-lg font-bold text-text-primary">
                {t("total")}
              </span>

              <div className="text-2xl font-black bg-gradient-to-r from-primary-600 to-accent-500 bg-clip-text text-transparent">
                {formatPrice(total)}
              </div>
            </div>
          </div>
        </div>

        <button
          onClick={onProceedToCheckout}
          disabled={isLoading || total <= 0}
          className={clsx(
            "w-full py-4 px-6 rounded-xl font-bold text-white transition-all duration-300",
            "bg-primary-600 hover:bg-primary-700",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            "transform hover:scale-[1.02] active:scale-[0.98]",
            "flex items-center justify-center gap-2 shadow-lg hover:shadow-xl"
          )}
        >
          {isLoading ? (
            <Icon name="Loader2" size={20} className="animate-spin" />
          ) : (
            <>
              <span>{t("proceedToCheckout")}</span>
              <Icon name="ArrowLeft" size={20} />
            </>
          )}
        </button>

        <div className="mt-6 flex flex-col items-center gap-4">
          <div className="flex items-center justify-center gap-2 text-sm text-secondary-600 bg-secondary-50 px-4 py-2 rounded-full transition-transform duration-200 hover:scale-105">
            <Icon name="Shield" size={16} className="text-success-600" />
            <span>{t("securePayment")}</span>
          </div>

          <div className="flex items-center justify-center gap-3">
            {[
              { icon: "CreditCard", label: t("bankCard") },
              { icon: "Smartphone", label: t("digitalWallet") },
              { icon: "Banknote", label: t("cashPayment") },
            ].map((method) => (
              <div
                key={method.icon}
                className="w-10 h-10 rounded-xl bg-gradient-to-br from-secondary-50 to-secondary-100 flex items-center justify-center transform transition-transform duration-200 hover:scale-110 group relative"
                title={method.label}
              >
                <Icon
                  name={method.icon}
                  size={20}
                  className="text-secondary-600 group-hover:text-primary-600 transition-colors duration-200"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default OrderSummary;