// src/app/(main)/product/[productSlug]/components/ProductNotFound.tsx
import React from "react";
import Icon from "@/shared/ui/AppIcon";
import Button from "@/shared/ui/Button";

const ProductNotFound: React.FC = () => (
  <div className="min-h-screen bg-white dark:bg-[#0c0c0e]">
    <div className="flex items-center justify-center py-32">
      <div className="text-center space-y-5 max-w-md mx-auto px-4">
        <div className="w-20 h-20 rounded-2xl bg-gray-50 dark:bg-[#141419] flex items-center justify-center mx-auto">
          <Icon name="Package" size={32} className="text-gray-300 dark:text-[#6B7280]" />
        </div>
        <h1 className="text-xl font-bold text-gray-900 dark:text-[#E6E6E6]">Product not found</h1>
        <p className="text-gray-500 dark:text-[#9CA3AF] text-sm">The product you are looking for does not exist or has been removed.</p>
        <Button variant="primary" onClick={() => (window.location.href = "/products")} className="mt-4">
          Back to shop
        </Button>
      </div>
    </div>
  </div>
);

export default ProductNotFound;