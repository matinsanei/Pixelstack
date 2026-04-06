import React from "react";
import type { Metadata } from "next";
import Mainheader from "@/shared/layout/Mainheader";
import MobileFooter from "@/shared/layout/mobilefooter";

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
      <div className="lg:hidden">
        <MobileFooter />
      </div>
    </div>
  );
}