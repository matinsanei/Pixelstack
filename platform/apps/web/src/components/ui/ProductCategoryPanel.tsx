"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { createPortal } from "react-dom";
import Image from "next/image";

interface Product {
  name: string;
}

interface Category {
  title: string;
  products: Product[];
}

interface ProductCategoryPanelProps {
  open: boolean;
  category?: Category;
  onClose: () => void;
}

const ProductCategoryPanel: React.FC<ProductCategoryPanelProps> = ({ open, category, onClose }) => {
  if (typeof window === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[90]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.div
            initial={{ x: "100%", opacity: 0.9 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: "100%", opacity: 0 }}
            transition={{ type: "spring", duration: 0.34 }}
            className="fixed top-0 right-0 h-full w-full max-w-full sm:w-[430px] sm:max-w-[430px] bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl shadow-2xl z-[100] overflow-y-auto"
            style={{ borderTopLeftRadius: "32px", borderBottomLeftRadius: "32px" }}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-blue-100 sticky top-0 bg-white/90 dark:bg-slate-900/90 z-10">
              <h2 className="font-bold text-lg text-primary-700">{category?.title}</h2>
              <button
                onClick={onClose}
                className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition"
                title="بستن"
              >
                ✕
              </button>
            </div>
            <div className="p-6 pt-3">
              {(category?.products ?? []).length === 0 && (
                <span className="text-gray-400">محصولی یافت نشد.</span>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(category?.products ?? []).map((prod, idx) => (
                  <motion.div
                    key={prod.name}
                    initial={{ opacity: 0, y: 32, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 32, scale: 0.97 }}
                    transition={{ type: "spring", stiffness: 420, damping: 32, delay: 0.08 + idx * 0.07, duration: 0.22 }}
                    className="flex items-center gap-4 bg-white/90 dark:bg-slate-800/80 rounded-2xl p-3 shadow-sm border hover:shadow-xl hover:border-primary-200 transition cursor-pointer group"
                    whileHover={{ scale: 1.045, boxShadow: "0 8px 32px #329dff33" }}
                  >
                    <Image
                      src="/placeholder-product.jpg"
                      alt={prod.name}
                      width={64}
                      height={64}
                      className="object-contain rounded-xl bg-white ring-1 ring-blue-50 group-hover:ring-primary-300 transition"
                    />
                    <div>
                      <div className="font-bold text-primary-700 text-base mb-1">{prod.name}</div>
                      <button className="text-xs mt-1 rounded-lg bg-primary-50 text-primary-700 px-3 py-1 hover:bg-primary-100 transition">
                        مشاهده محصول
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default ProductCategoryPanel;