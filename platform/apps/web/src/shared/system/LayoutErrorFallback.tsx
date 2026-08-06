"use client";

import React, { memo } from "react";
import { FiAlertTriangle, FiRefreshCw } from "react-icons/fi";
import { useTranslations } from "next-intl";

const LayoutErrorFallback = memo(function LayoutErrorFallback() {
  const t = useTranslations("layoutError");

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-white text-gray-900 dark:bg-[#0c0f13] dark:text-white">
      {/* Decorative background */}
      <div className="absolute inset-0 bg-gradient-to-br from-indigo-50 via-white to-neutral-100 dark:from-neutral-950 dark:via-black dark:to-neutral-950" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.08),transparent_50%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,rgba(244,63,94,0.06),transparent_50%)]" />

      <div className="relative z-10 text-center px-6 sm:px-8 py-16 sm:py-24 w-full flex flex-col items-center">
        {/* Icon */}
        <div className="inline-flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-red-500/10 border border-red-500/20 mb-6 sm:mb-8 backdrop-blur-sm shadow-lg shadow-red-500/5">
          <FiAlertTriangle className="w-8 h-8 sm:w-10 sm:h-10 text-red-500 dark:text-red-400" />
        </div>

        {/* Status chip */}
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/10 border border-red-500/20 text-xs font-medium text-red-600 dark:text-red-400 mb-4">
          <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
          {t("connectionError")}
        </span>

        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 dark:text-white mb-3 tracking-tight">
          {t("title")}
        </h1>
        <p className="text-sm sm:text-base text-gray-600 dark:text-neutral-400 mb-8 leading-relaxed max-w-md">
          {t("description")}
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto max-w-xs sm:max-w-none mx-auto">
          <a
            href="/"
            className="w-full sm:w-auto px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-medium transition-colors shadow-lg shadow-indigo-500/20 text-center"
          >
            {t("backHome")}
          </a>
          <button
            onClick={() => window.location.reload()}
            className="w-full sm:w-auto px-6 py-3 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 dark:bg-white/[0.05] dark:border-white/10 dark:hover:bg-white/10 dark:text-neutral-300 rounded-xl text-sm font-medium transition-colors inline-flex items-center justify-center gap-2"
          >
            <FiRefreshCw className="w-4 h-4" />
            {t("retry")}
          </button>
        </div>

        <p className="text-xs text-gray-400 dark:text-neutral-600 mt-8">
          {t("maintenanceHint")}
        </p>
      </div>
    </div>
  );
});

export default LayoutErrorFallback;