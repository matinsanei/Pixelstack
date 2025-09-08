"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";

import Icon from "@/components/AppIcon"; // مسیر ایمپورت اصلاح شد



interface MenuItem {
  label: string;
  href: string;
}

interface MenuGroup {
  title: string;
  items: MenuItem[];
  color?: string;
}

interface Category {
  key: string;
  label: string;
  icon: string;
  groups: MenuGroup[];
}

const categories: Category[] = [
  {
    key: "mobile",
    label: "موبایل",
    icon: "Smartphone",
    groups: [
      {
        title: "انتخاب موبایل",
        items: [
          { label: "گوشی موبایل", href: "/products?category=mobile" },
          { label: "برندهای مختلف گوشی موبایل", href: "/products?category=mobile-brands" },
        ],
      },
      {
        title: "گوشی بر اساس قیمت",
        color: "text-red-500",
        items: [
          { label: "گوشی ارزان", href: "/products?filter=cheap" },
          { label: "گوشی موبایل قسطی", href: "/products?filter=installment" },
          { label: "گوشی تا ۲ میلیون تومان", href: "/products?filter=price-2m" },
          { label: "گوشی تا ۵ میلیون تومان", href: "/products?filter=price-5m" },
          { label: "گوشی تا ۷ میلیون تومان", href: "/products?filter=price-7m" },
        ],
      },
      {
        title: "گوشی براساس عملکرد",
        items: [
          { label: "گوشی گیمینگ", href: "/products?category=gaming" },
          { label: "تبلت", href: "/products?category=tablet" },
        ],
      },
      {
        title: "لوازم جانبی موبایل",
        items: [
          { label: "شارژر گوشی", href: "/products?category=charger" },
          { label: "شارژر وایرلس", href: "/products?category=wireless-charger" },
          { label: "قاب و کاور گوشی", href: "/products?category=case" },
          { label: "گلس گوشی", href: "/products?category=screen-protector" },
        ],
      },
      {
        title: "داغ‌ترین‌ها",
        items: [
          { label: "گوشی S25 سامسونگ", href: "/product/samsung-s25" },
          { label: "آیفون 16", href: "/product/iphone-16" },
        ],
      },
    ],
  },
  {
    key: "laptop",
    label: "لپ تاپ",
    icon: "Laptop",
    groups: [
      {
        title: "انواع لپ تاپ",
        items: [
          { label: "لپ تاپ دانشجویی", href: "/products?category=student-laptop" },
          { label: "لپ تاپ گیمینگ", href: "/products?category=gaming-laptop" },
        ],
      },
    ],
  },
  {
    key: "digital",
    label: "کالای دیجیتال",
    icon: "Monitor",
    groups: [
      {
        title: "ساعت هوشمند",
        items: [
          { label: "اپل واچ", href: "/products?category=apple-watch" },
          { label: "ساعت هوشمند سامسونگ", href: "/products?category=samsung-watch" },
        ],
      },
    ],
  },
  {
    key: "home",
    label: "خانه و آشپزخانه",
    icon: "Home",
    groups: [
      {
        title: "ظروف پلاستیکی",
        items: [
          { label: "ظرف فریزر", href: "/products?category=freezer-container" },
          { label: "سبد خرید", href: "/products?category=shopping-basket" },
        ],
      },
    ],
  },
];

interface MegaMenuProps {
  className?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
  triggerClassName?: string;
  contentClassName?: string;
}

const MegaMenu: React.FC<MegaMenuProps> = ({
  className = "",
  open = false,
  trigger,
  contentClassName = "",
}) => {
  const [selectedCategory, setSelectedCategory] = useState(categories[0].key);
  const catObj = categories.find((c) => c.key === selectedCategory);
  const router = useRouter();

  return (
    <div className={`relative z-40 ${className}`}>
      {trigger}
      <AnimatePresence>
        {open && (
          <motion.div
            key="mega"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.2 }}
            className={`absolute right-0 mt-2 w-[900px] max-w-[95vw] bg-white border border-gray-200 shadow-2xl rounded-2xl flex ${contentClassName}`}
            style={{ minHeight: 360 }}
            tabIndex={-1}
          >
            <div className="w-56 bg-gray-50 border-l border-gray-100 rounded-tr-2xl rounded-br-2xl py-4 px-3 flex flex-col gap-1 overflow-y-auto">
              {categories.map((cat) => (
                <button
                  key={cat.key}
                  onMouseEnter={() => setSelectedCategory(cat.key)}
                  onFocus={() => setSelectedCategory(cat.key)}
                  className={`flex items-center gap-2 w-full text-right rounded-lg px-3 py-2 font-bold transition ${
                    cat.key === selectedCategory
                      ? "bg-white text-red-500 shadow"
                      : "text-gray-700 hover:bg-white hover:text-red-500"
                  }`}
                  style={{ outline: "none" }}
                  tabIndex={0}
                >
                  <Icon name={cat.icon} size={20} />
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>
            <div className="flex-1 flex flex-row flex-wrap gap-0 py-5 px-6 overflow-x-auto">
              {catObj?.groups.map((group, i) => (
                <div key={i} className="min-w-[170px] max-w-[210px] px-2 mb-2">
                  <div className="flex items-center gap-1 mb-2">
                    <span className={`font-bold text-base ${group.color || "text-gray-900"}`}>{group.title}</span>
                    <span className="text-red-400 font-bold text-xl ltr:ml-2 rtl:mr-2">|</span>
                  </div>
                  <ul className="space-y-1">
                    {group.items.map((item) => (
                      <li key={item.label}>
                        <button
                          onClick={() => router.push(item.href)}
                          className="block text-sm text-gray-700 hover:text-red-500 transition font-medium w-full text-right"
                        >
                          {item.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default MegaMenu;