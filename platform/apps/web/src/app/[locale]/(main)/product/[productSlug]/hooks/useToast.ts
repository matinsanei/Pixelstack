// src/app/(main)/product/[productSlug]/hooks/useToast.ts
import { useState, useCallback } from "react";
import type { ToastData } from "../components/Toast";

export function useToast() {
  const [toast, setToast] = useState<ToastData | null>(null);

  const showToast = useCallback(
    (
      message: string,
      tone: "success" | "info" | "error" = "success",
      action?: ToastData["action"],
    ) => {
      const id = `${Date.now()}`;
      setToast({ id, message, tone, action });
      setTimeout(() => setToast((t) => (t?.id === id ? null : t)), 4000);
    },
    []
  );

  const dismissToast = useCallback(() => setToast(null), []);

  return { toast, showToast, dismissToast };
}