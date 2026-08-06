"use client";

import React, { memo } from "react";
import { FiAlertTriangle, FiRefreshCw, FiLifeBuoy } from "react-icons/fi";
import { useTranslations } from "next-intl";

const ProductErrorFallback = memo(function ProductErrorFallback() {
  const t = useTranslations("error");

  return (
    <div className="relative mt-10 min-h-[55vh] flex items-center justify-center px-4 sm:px-6 py-16 sm:py-24">
      <div className="relative z-10 text-center w-full flex flex-col items-center">
        {/* Icon */}
        <div className="inline-flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-red-500/10 border border-red-500/20 mb-6 sm:mb-8 backdrop-blur-sm shadow-lg shadow-red-500/5">
          <FiAlertTriangle className="w-8 h-8 sm:w-10 sm:h-10 text-red-500 dark:text-red-400" />
        </div>

        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 dark:text-white mb-3 tracking-tight">
          {t("loadFailedTitle")}
        </h1>
        <p className="text-sm sm:text-base text-gray-600 dark:text-neutral-400 mb-8 leading-relaxed max-w-md">
          {t("loadFailedDescription")}
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto max-w-xs sm:max-w-none mx-auto">
          <button
            onClick={() => window.location.reload()}
            className="w-full sm:w-auto px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-medium transition-colors shadow-lg shadow-indigo-500/20 inline-flex items-center justify-center gap-2"
          >
            <FiRefreshCw className="w-4 h-4" />
            {t("tryAgain")}
          </button>
          <a
            href="/support"
            className="w-full sm:w-auto px-6 py-3 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 dark:bg-white/[0.05] dark:border-white/10 dark:hover:bg-white/10 dark:text-neutral-300 rounded-xl text-sm font-medium transition-colors inline-flex items-center justify-center gap-2"
          >
            <FiLifeBuoy className="w-4 h-4" />
            {t("contactSupport")}
          </a>
        </div>
      </div>
    </div>
  );
});

export default ProductErrorFallback;