"use client";

import React from "react";
import { useTranslations } from "next-intl";
import {
  StitchedReturnIcon,
  StitchedShieldIcon,
  StitchedSupportIcon,
  StitchedTruckIcon,
} from "@/shared/ui/EmbroideryIcons";

const benefits = [
  {
    Icon: StitchedTruckIcon,
    titleKey: "fastShipping",
    descriptionKey: "freeOver50",
  },
  {
    Icon: StitchedReturnIcon,
    titleKey: "returnPolicy",
    descriptionKey: "returnsDesc",
  },
  {
    Icon: StitchedSupportIcon,
    titleKey: "support247",
    descriptionKey: "supportDesc",
  },
  {
    Icon: StitchedShieldIcon,
    titleKey: "secureCheckout",
    descriptionKey: "secureCheckoutDesc",
  },
];

const CartBenefits: React.FC = () => {
  const t = useTranslations("cart");
  return (
    <section className="py-12 md:py-16 bg-[#FAF7F2] dark:bg-[#1c261a] border-t border-dashed border-[#8CA86E]/50 dark:border-[#5b6258]/60 transition-colors duration-300">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <div className="text-center mb-8 md:mb-10">
          <h2 className="text-xl md:text-2xl font-medium text-[#172118] dark:text-[#d7d7cb]">
            {t("whyShopWithUs")}
          </h2>
          <p className="text-sm text-[#535C52] dark:text-[#d7d7cb]/70 mt-1.5">
            {t("shoppingExperience")}
          </p>
        </div>

        {/* Benefits Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {benefits.map(({ Icon, titleKey, descriptionKey }) => (
            <div
              key={titleKey}
              className="group bg-[#F5F2DF] dark:bg-[#262f25] rounded-2xl p-5 text-center transition-colors duration-200 border border-dashed border-[#8CA86E]/50 dark:border-[#5b6258]/60 hover:border-[#5B7344] dark:hover:border-[#8CA86E]"
            >
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#FAF7F2] dark:bg-[#1c261a] border border-[#172118]/10 dark:border-[#5b6258]/50 mb-3.5 text-[#5B7344] dark:text-[#8CA86E]">
                <Icon size={22} />
              </div>
              <h3 className="text-sm md:text-base font-medium text-[#172118] dark:text-[#d7d7cb] mb-1">
                {t(titleKey)}
              </h3>
              <p className="text-xs md:text-sm text-[#535C52] dark:text-[#d7d7cb]/70 leading-[1.7]">
                {t(descriptionKey)}
              </p>
            </div>
          ))}
        </div>

        {/* Subtle Atelier Trust Line */}
        <div className="mt-8 text-center">
          <p className="text-xs text-[#535C52] dark:text-[#d7d7cb]/60 flex items-center justify-center gap-2.5 flex-wrap">
            <span>دوخت کاملاً دست‌ساز</span>
            <span>·</span>
            <span>کتان و لنین طبیعی</span>
            <span>·</span>
            <span>بسته‌بندی هدیه آتلیه سارا</span>
          </p>
        </div>
      </div>
    </section>
  );
};

export default CartBenefits;
