"use client";

import React, { useState, useCallback, useTransition } from "react";
import { useCart } from "@/core/providers/CartContext";
import { useAuth } from "@/core/providers/AuthContext";
import { formatMoney, intlLocale } from "@/lib/format-money";
import { useLocale } from "next-intl";
import { useShop } from "@/core/providers/ShopContext";
import { useRouter } from "next/navigation";
import Icon from "@/shared/ui/AppIcon";

interface VoucherInputProps {
  currency?: string | null;
}

/**
 * Enterprise voucher / promo-code input widget for the cart summary panel.
 *
 * Design rules:
 * - No extra server load on cart GET — discount is stored in the carts row
 *   (migration 0014) and returned as part of the normal buildCartResponse.
 * - Uses the CartContext applyVoucher / removeVoucher hooks (POST / DELETE
 *   /api/cart/voucher) which relay to Saleor's checkoutAddPromoCode mutation.
 * - Zero GraphQL calls on the hot path — only fires when the user submits.
 * - Optimistic UI: shows spinner during the Saleor roundtrip, then renders the
 *   applied badge with discount amount on success.
 */
export default function VoucherInput({ currency }: VoucherInputProps) {
  const locale = useLocale();
  const shop = useShop();
  const router = useRouter();
  const { user } = useAuth();
  const { cart, applyVoucher, removeVoucher } = useCart();

  const [inputValue, setInputValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isRemoving, setIsRemoving] = useState(false);

  const activeVoucher = cart?.voucherCode ?? null;
  const discountAmount = cart?.discount?.amount ?? 0;
  const isFreeShipping = cart?.isFreeShipping ?? false;

  const handleApply = useCallback(() => {
    if (!user) {
      router.push(`/${locale}/auth?redirect=/cart`);
      return;
    }
    const code = inputValue.trim(); // preserve case — Saleor codes are case-sensitive
    if (!code) {
      setError("لطفا کد تخفیف را وارد کنید");
      return;
    }
    setError(null);

    startTransition(async () => {
      try {
        await applyVoucher(code);
        setInputValue("");
      } catch (err) {
        const msg = err instanceof Error ? err.message : "کد تخفیف معتبر نیست";
        // 401 from backend means not logged in — redirect to auth
        if (msg.includes("وارد شوید") || msg.includes("401") || msg.includes("Authentication")) {
          router.push(`/${locale}/auth?redirect=/cart`);
          return;
        }
        setError(msg);
      }
    });
  }, [inputValue, applyVoucher, user, router, locale]);

  const handleRemove = useCallback(async () => {
    setIsRemoving(true);
    setError(null);
    try {
      await removeVoucher();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در حذف کد تخفیف");
    } finally {
      setIsRemoving(false);
    }
  }, [removeVoucher]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleApply();
      }
    },
    [handleApply],
  );

  const formatPrice = useCallback(
    (amount: number) => formatMoney(amount, currency, intlLocale(locale), shop.settings.currency),
    [currency, locale, shop.settings.currency],
  );

  // ── Active voucher badge ──────────────────────────────────────────────────
  // Financial breakdown (amount, "Discount: X") lives in the OrderSummary table
  // below; this badge only shows the code + status to avoid duplicating the
  // same number in two places (user reported the discount label appearing twice).
  if (activeVoucher) {
    return (
      <div
        dir="rtl"
        className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-3 space-y-1.5"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-500/20">
              <Icon
                name={isFreeShipping ? "Truck" : "Tag"}
                size={13}
                className="text-emerald-600 dark:text-emerald-400"
              />
            </div>
            <div>
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                {activeVoucher}
                <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-500 bg-emerald-100 dark:bg-emerald-500/15 px-1.5 py-0.5 rounded-full">
                  <Icon name="Check" size={10} />
                  اعمال شد
                </span>
              </p>
              {isFreeShipping ? (
                <p className="text-xs text-emerald-600 dark:text-emerald-500 mt-0.5 flex items-center gap-1">
                  <Icon name="Truck" size={10} />
                  ارسال رایگان اعمال شد
                </p>
              ) : null}
            </div>
          </div>

          <button
            onClick={handleRemove}
            disabled={isRemoving}
            aria-label="Remove voucher"
            className="flex items-center justify-center w-7 h-7 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 transition-colors disabled:opacity-50"
          >
            {isRemoving ? (
              <Icon name="Loader2" size={14} className="animate-spin" />
            ) : (
              <Icon name="X" size={14} />
            )}
          </button>
        </div>

        {error && (
          <p className="text-xs text-red-500 dark:text-red-400 mt-1">{error}</p>
        )}
      </div>
    );
  }

  // ── Guest: must log in to use voucher (enterprise-safe: guarantees Saleor checkout exists) ──
  if (!user) {
    return (
      <div dir="rtl" className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Icon name="Lock" size={14} className="text-amber-600 dark:text-amber-400" />
          <p className="text-xs font-medium text-amber-700 dark:text-amber-400">برای اعمال کد تخفیف ابتدا وارد شوید</p>
        </div>
        <button
          onClick={() => router.push(`/${locale}/auth?redirect=/cart`)}
          className="flex-shrink-0 px-3 py-1.5 text-xs font-bold rounded-lg bg-amber-600 hover:bg-amber-700 dark:bg-amber-500 dark:hover:bg-amber-600 text-white transition-colors"
        >
          ورود
        </button>
      </div>
    );
  }

  // ── Input form ──────────────────────────────────────────────────────────────
  return (
    <div dir="rtl" className="space-y-2">
      <label className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-[#9CA3AF]">
        <Icon name="Tag" size={13} />
        کد تخفیف
      </label>

      <div className="flex gap-2">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={handleKeyDown}
          placeholder="کد تخفیف را وارد کنید"
          maxLength={50}
          autoComplete="off"
          disabled={isPending}
          className={`
            flex-1 min-w-0 px-3 py-2 text-sm
            bg-gray-50 dark:bg-[#000000] 
            border rounded-xl transition-all duration-200 outline-none
            placeholder:text-gray-400 dark:placeholder:text-gray-600
            text-gray-900 dark:text-[#E6E6E6]
            disabled:opacity-60 disabled:cursor-not-allowed
            ${
              error
                ? "border-red-300 dark:border-red-500/50 focus:border-red-400 dark:focus:border-red-400"
                : "border-gray-200 dark:border-white/10 focus:border-zinc-400 dark:focus:border-white/15"
            }
          `}
          aria-label="Voucher code input"
          aria-describedby={error ? "voucher-error" : undefined}
        />

        <button
          onClick={handleApply}
          disabled={isPending || !inputValue.trim()}
          className="
            flex-shrink-0 px-4 py-2 text-sm font-bold rounded-xl
            bg-zinc-900 hover:bg-zinc-900 
            dark:bg-white/80 dark:hover:bg-zinc-700
            text-white
            shadow-[0_0_15px_rgba(168,85,247,0.25)] hover:shadow-[0_0_20px_rgba(168,85,247,0.35)]
            transition-all duration-200
            disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none
            active:scale-[0.97]
            flex items-center gap-1.5
          "
          aria-label="Apply voucher"
        >
          {isPending ? (
            <Icon name="Loader2" size={15} className="animate-spin" />
          ) : (
            <>
              <Icon name="Check" size={15} />
              اعمال
            </>
          )}
        </button>
      </div>

      {error && (
        <p
          id="voucher-error"
          role="alert"
          className="flex items-center gap-1.5 text-xs text-red-500 dark:text-red-400"
        >
          <Icon name="AlertCircle" size={12} />
          {error}
        </p>
      )}
    </div>
  );
}
