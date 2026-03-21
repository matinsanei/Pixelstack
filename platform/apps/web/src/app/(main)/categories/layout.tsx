import React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Product Categories | PixelStack",
  description: "Browse and explore product categories in the PixelStack store",
};

export default function CategoriesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col min-h-screen">
      <main className="flex-grow">{children}</main>
      {/* Footer intentionally excluded from the categories layout */}
    </div>
  );
}
