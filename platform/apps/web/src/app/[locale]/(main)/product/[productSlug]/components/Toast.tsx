// src/app/(main)/product/[productSlug]/components/Toast.tsx
"use client";

import React from "react";
import Icon from "@/shared/ui/AppIcon";

export interface ToastData {
  id: string;
  message: string;
  tone: "success" | "info" | "error";
  action?: {
    label: string;
    href: string;
  };
}

interface ToastProps {
  toast: ToastData;
  onDismiss: () => void;
}

const Toast: React.FC<ToastProps> = ({ toast, onDismiss }) => {
  const toneClasses = {
    success:
      "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300",
    error:
      "bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-red-800 dark:text-red-300",
    info: "bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/30 text-blue-800 dark:text-blue-300",
  };
  const iconMap = { success: "CheckCircle", error: "AlertCircle", info: "Info" };

  return (
    <div
      className={`fixed top-20 sm:top-6 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-2.5 sm:gap-3 w-[calc(100vw-2rem)] sm:w-auto sm:max-w-md px-4 py-2.5 sm:px-5 sm:py-3 rounded-xl border shadow-lg backdrop-blur-sm transition-all duration-300 animate-fade-in ${toneClasses[toast.tone]}`}
      role="status"
      aria-live="polite"
    >
      <Icon name={iconMap[toast.tone]} size={18} className="flex-shrink-0" />
      <span className="min-w-0 flex-1 text-[13px] sm:text-sm font-medium leading-snug">
        {toast.message}
      </span>
      {toast.action && (
        <a
          href={toast.action.href}
          className="flex-shrink-0 text-xs font-bold px-3 py-1.5 rounded-lg bg-white/90 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 border border-black/5 dark:border-white/15 shadow-sm transition-colors"
        >
          {toast.action.label}
        </a>
      )}
      <button
        onClick={onDismiss}
        className="ms-2 flex-shrink-0 opacity-60 hover:opacity-100 transition-opacity"
        aria-label="Dismiss"
      >
        <Icon name="X" size={14} />
      </button>
    </div>
  );
};

export default Toast;