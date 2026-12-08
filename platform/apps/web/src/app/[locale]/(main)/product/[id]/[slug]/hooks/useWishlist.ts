// src/app/(main)/product/[productSlug]/hooks/useWishlist.ts
import { useState, useEffect, useCallback } from "react";
import type { ToastData } from "../components/Toast";  // import the tone type

export function useWishlist(isClient: boolean) {
  const [wishlist, setWishlist] = useState<string[]>([]);

  useEffect(() => {
    if (isClient) {
      try {
        const saved = JSON.parse(localStorage.getItem("wishlist") || "[]") as string[];
        setWishlist(Array.isArray(saved) ? saved : []);
      } catch {
        setWishlist([]);
      }
    }
  }, [isClient]);

  const isInWishlist = useCallback(
    (productId: string) => wishlist.includes(productId),
    [wishlist]
  );

  const handleAddToWishlist = useCallback(
    (
      productId: string,
      showToast: (msg: string, tone?: ToastData['tone']) => void  // exact type
    ) => {
      setWishlist((prev) => {
        const isIn = prev.includes(productId);
        const updated = isIn ? prev.filter((id) => id !== productId) : [...prev, productId];
        try {
          localStorage.setItem("wishlist", JSON.stringify(updated));
        } catch {}
        showToast(isIn ? "Removed from wishlist" : "Added to wishlist", "success");
        return updated;
      });
    },
    []
  );

  return { wishlist, isInWishlist, handleAddToWishlist };
}
