"use client";

import React from "react";
import Link from "next/link";
import Icon from "@/shared/ui/AppIcon";
import { useTranslations } from "next-intl";

interface StickyCheckoutBarProps {
  itemCount: number;
  total: number;
  formatPrice: (amount: number) => string;
  isLoggedIn: boolean;
  onCheckout: () => void;
}

export default function StickyCheckoutBar({
  itemCount,
  total,
  formatPrice,
  isLoggedIn,
  onCheckout,
}: StickyCheckoutBarProps) {
  const t = useTranslations("cart");

  const ctaClasses =
    "flex-shrink-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 h-12 px-5 sm:px-7 rounded-full bg-zinc-900 hover:bg-zinc-900 dark:bg-[#A855F7] dark:hover:bg-[#9333EA] text-white text-sm sm:text-base font-bold shadow-[0_0_25px_rgba(0,0,0,0.25)] dark:shadow-[0_0_25px_rgba(255,255,255,0.12)] hover:shadow-[0_0_35px_rgba(0,0,0,0.35)] dark:hover:shadow-[0_0_35px_rgba(255,255,255,0.18)] transition-all duration-200 active:scale-[0.98]";

  return (
    <div className="sticky bottom-[calc(60px+env(safe-area-inset-bottom))] z-30 lg:hidden w-full bg-white/95 dark:bg-[#101015]/95 backdrop-blur-xl border-t border-gray-200 dark:border-white/10 shadow-[0_-8px_30px_rgba(0,0,0,0.10)] dark:shadow-[0_-8px_30px_rgba(0,0,0,0.45)] pb-[env(safe-area-inset-bottom)] dir-rtl">
      <div dir="ltr" className="container mx-auto px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
        <div className="min-w-0 leading-tight">
          <p className="text-[11px] sm:text-xs text-gray-500 dark:text-[#9CA3AF] truncate">
            {t("total")} · {itemCount} {itemCount === 1 ? t("item") : t("items")}
          </p>
          <p className="text-lg sm:text-xl font-black text-gray-900 dark:text-white truncate">
            {formatPrice(total)}
          </p>
        </div>

        {isLoggedIn ? (
          <button onClick={onCheckout} className={ctaClasses}>
            {t("proceedToCheckout")}
            <Icon name="ArrowLeft" size={18} />
          </button>
        ) : (
          <Link href="/auth?redirect=/cart" className={ctaClasses}>
            {t("signInToCheckout")}
            <Icon name="LogIn" size={18} />
          </Link>
        )}
      </div>
    </div>
  );
}
