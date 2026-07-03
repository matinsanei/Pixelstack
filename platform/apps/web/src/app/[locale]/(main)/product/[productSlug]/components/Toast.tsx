// src/app/(main)/product/[productSlug]/components/Toast.tsx
"use client";

import React from "react";
import Icon from "@/shared/ui/AppIcon";

export interface ToastData {
  id: string;
  message: string;
  tone: "success" | "info" | "error";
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
      className={`fixed top-6 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-3 px-5 py-3 rounded-xl border shadow-lg backdrop-blur-sm transition-all duration-300 animate-in slide-in-from-top-2 ${toneClasses[toast.tone]}`}
      role="status"
      aria-live="polite"
    >
      <Icon name={iconMap[toast.tone]} size={18} />
      <span className="text-sm font-medium">{toast.message}</span>
      <button
        onClick={onDismiss}
        className="ml-2 opacity-60 hover:opacity-100 transition-opacity"
      >
        <Icon name="X" size={14} />
      </button>
    </div>
  );
};

export default Toast;