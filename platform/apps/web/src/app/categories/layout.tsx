import React from "react";
import type { Metadata } from "next";
import Mainheader from "@/shared/layout/Mainheader";

// NOTE: This route has no page.tsx (the real categories route lives under
// `[locale]/(main)/categories`), so this layout never mounts. MobileFooter was
// removed from here — it must only render inside the CartProvider tree.

export const metadata: Metadata = {
  title: "Product Categories | PixelStack",
  description: "Browse and explore product categories available on the PixelStack platform.",
};

export default function CategoriesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col min-h-screen">
      <Mainheader />
      <main className="flex-grow">
        {children}
      </main>
    </div>
  );
}