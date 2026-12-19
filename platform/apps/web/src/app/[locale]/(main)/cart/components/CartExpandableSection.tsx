// src/app/(main)/cart/components/CartExpandableSection.tsx
"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  StitchBlossomIcon,
  StitchedArrowLeftIcon,
  StitchedChevronDownIcon,
} from "@/shared/ui/EmbroideryIcons";

const CartExpandableSection: React.FC = () => {
  const t = useTranslations("cartExpandable");
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const toggle = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  const items: { title: string; content: React.ReactNode }[] = [
    { title: t("shipTitle"), content: t("shipContent") },
    { title: t("returnTitle"), content: t("returnContent") },
    { title: t("payTitle"), content: t("payContent") },
    {
      title: t("faqTitle"),
      content: (
        <ul className="list-disc ps-5 space-y-1.5">
          <li>
            <span className="font-medium text-[#172118] dark:text-[#d7d7cb]">
              {t("faqTrackingLabel")}
            </span>{" "}
            {t("faqTrackingText")}
          </li>
          <li>
            <span className="font-medium text-[#172118] dark:text-[#d7d7cb]">
              {t("faqIntlLabel")}
            </span>{" "}
            {t("faqIntlText")}
          </li>
          <li>
            <span className="font-medium text-[#172118] dark:text-[#d7d7cb]">
              {t("faqChangeLabel")}
            </span>{" "}
            {t("faqChangeText")}
          </li>
        </ul>
      ),
    },
    { title: t("secureTitle"), content: t("secureContent") },
  ];

  return (
    <section className="py-12 md:py-16 bg-[#FAF7F2] dark:bg-[#1c261a] border-t border-dashed border-[#8CA86E]/50 dark:border-[#5b6258]/60 transition-colors duration-300">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F5F2DF] dark:bg-[#262f25] border border-dashed border-[#8CA86E]/60 dark:border-[#5b6258]/70 text-xs font-medium text-[#172118] dark:text-[#d7d7cb]">
            <StitchBlossomIcon size={14} className="text-[#5B7344] dark:text-[#8CA86E]" />
            <span>{t("sectionTitle")}</span>
          </span>
          <h2 className="mt-4 text-xl md:text-2xl font-medium text-[#172118] dark:text-[#d7d7cb]">
            {t("sectionHeading")}
          </h2>
          <p className="text-sm text-[#535C52] dark:text-[#d7d7cb]/70 mt-2 max-w-xl mx-auto leading-[1.75]">
            {t("sectionDesc")}
          </p>
        </div>

        {/* Stitched Accordion */}
        <div className="max-w-3xl mx-auto space-y-3">
          {items.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={idx}
                className={`rounded-2xl border transition-colors duration-200 overflow-hidden bg-white dark:bg-[#262f25] ${
                  isOpen
                    ? "border-[#5B7344]/60 dark:border-[#8CA86E]/60"
                    : "border-dashed border-[#8CA86E]/50 dark:border-[#5b6258]/60 hover:border-[#5B7344]/50 dark:hover:border-[#8CA86E]/50"
                }`}
              >
                <button
                  onClick={() => toggle(idx)}
                  className="w-full flex items-center justify-between gap-4 p-5 text-start transition-colors duration-200 hover:bg-[#F5F2DF]/50 dark:hover:bg-[#363e33]/60 focus:outline-none focus:ring-2 focus:ring-[#8CA86E]/50"
                  aria-expanded={isOpen}
                >
                  <span className="text-sm md:text-base font-medium text-[#172118] dark:text-[#d7d7cb]">
                    {item.title}
                  </span>
                  <StitchedChevronDownIcon
                    size={18}
                    className={`flex-shrink-0 text-[#5B7344] dark:text-[#8CA86E] transition-transform duration-300 ease-out ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <div
                  className={`overflow-hidden transition-all duration-300 ease-out ${
                    isOpen ? "max-h-[600px] opacity-100" : "max-h-0 opacity-0"
                  }`}
                >
                  <div className="p-5 text-[#535C52] dark:text-[#d7d7cb]/80 text-sm md:text-base leading-[1.85] border-t border-dashed border-[#8CA86E]/40 dark:border-[#5b6258]/50">
                    {item.content}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Contact Footer */}
        <div className="mt-10 text-center">
          <p className="text-sm text-[#535C52] dark:text-[#d7d7cb]/70">
            {t("contactLine")}{" "}
            <Link
              href="/contact"
              className="inline-flex items-center gap-1.5 text-[#5B7344] dark:text-[#8CA86E] font-medium border-b border-current pb-0.5 hover:opacity-80 transition-opacity"
            >
              <span>{t("contactLink")}</span>
              <StitchedArrowLeftIcon size={14} />
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
};

export default CartExpandableSection;
