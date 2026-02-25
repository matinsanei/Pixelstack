// app/components/ui/NavigationMenu.tsx

"use client";

import React, { useState, useEffect, HTMLAttributes, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import Icon from "@/components/AppIcon";

// --- Type Definitions ---
interface Subcategory {
  name: string;
  path: string;
}

interface Category {
  id: string;
  name: string;
  icon: string;
  subcategories: Subcategory[];
}

interface NavigationMenuProps extends HTMLAttributes<HTMLElement> {
  className?: string;
}

// --- Data ---
const categories: Category[] = [
  {
    id: "containers",
    name: "ظروف پلاستیکی",
    icon: "Package",
    subcategories: [
      { name: "ظروف غذا", path: "/products?category=food-containers" },
      { name: "ظروف نگهداری", path: "/products?category=storage-containers" },
      { name: "ظروف یکبار مصرف", path: "/products?category=disposable-containers" },
    ],
  },
  {
    id: "bags",
    name: "کیسه و نایلون",
    icon: "ShoppingBag",
    subcategories: [
      { name: "کیسه خرید", path: "/products?category=shopping-bags" },
      { name: "نایلون بسته‌بندی", path: "/products?category=packaging-bags" },
      { name: "کیسه زباله", path: "/products?category=garbage-bags" },
    ],
  },
  {
    id: "bottles",
    name: "بطری و قوطی",
    icon: "Bottle",
    subcategories: [
      { name: "بطری آب", path: "/products?category=water-bottles" },
      { name: "بطری شوینده", path: "/products?category=detergent-bottles" },
      { name: "قوطی پلاستیکی", path: "/products?category=plastic-jars" },
    ],
  },
  {
    id: "household",
    name: "لوازم خانگی",
    icon: "Home",
    subcategories: [
      { name: "سطل و آفتابه", path: "/products?category=buckets" },
      { name: "جا ادویه", path: "/products?category=spice-containers" },
      { name: "لوازم آشپزخانه", path: "/products?category=kitchen-items" },
    ],
  },
  {
    id: "industrial",
    name: "صنعتی و تجاری",
    icon: "Factory",
    subcategories: [
      { name: "مخازن بزرگ", path: "/products?category=large-tanks" },
      { name: "قطعات صنعتی", path: "/products?category=industrial-parts" },
      { name: "بسته‌بندی تجاری", path: "/products?category=commercial-packaging" },
    ],
  },
];

const NavigationMenu: React.FC<NavigationMenuProps> = ({ className, ...props }) => {
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [navHeight, setNavHeight] = useState(0);
  const navRef = useRef<HTMLElement>(null);
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    
    const observer = new ResizeObserver(entries => {
      if (entries[0]) {
        setNavHeight(entries[0].target.clientHeight);
      }
    });

    const node = navRef.current;

    if (node) {
      setNavHeight(node.clientHeight);
      observer.observe(node);
    }

    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (node) {
        observer.unobserve(node);
      }
      observer.disconnect();
    };
  }, []);

  const isCurrentPage = (path: string): boolean => {
    const url = new URL(path, 'http://dummy.com');
    const pathToCheck = url.pathname;
    const searchParamsToCheck = new URLSearchParams(url.search);

    if (pathname !== pathToCheck) return false;

    if (searchParamsToCheck.size === 0) {
      return searchParams.size === 0;
    }

    for (const [key, value] of searchParamsToCheck.entries()) {
      if (searchParams.get(key) !== value) {
        return false;
      }
    }
    return true;
  };

  const selectedCategory = activeCategory ? categories.find(c => c.id === activeCategory) : null;

  return (
    <div onMouseLeave={() => setActiveCategory(null)}>
      <nav
        ref={navRef}
        className={`sticky top-[70px] z-40 transition-all duration-300 ${
          isScrolled ? "bg-surface/70 dark:bg-background/70 backdrop-blur-md shadow-md" : "bg-surface/70 dark:bg-background/70 backdrop-blur-md"
        } ${className}`}
        {...props}
      >
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between h-16 px-2 sm:px-4 lg:px-8">
            {/* Main Categories */}
            <div className="flex items-center -mx-0.5 sm:-mx-1 lg:-mx-1.5 overflow-x-auto scrollbar-hide">
              {categories.map((category) => (
                <div
                  key={category.id}
                  className="relative px-0.5 sm:px-1 lg:px-1.5 min-w-max"
                  onMouseEnter={() => setActiveCategory(category.id)}
                >
                  <Link
                    href={`/products?category=${category.id}`}
                    className={`flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-2 rounded-xl transition-all duration-300 whitespace-nowrap ${
                      activeCategory === category.id || isCurrentPage(`/products?category=${category.id}`)
                        ? "bg-primary-50 text-primary-700 shadow-sm"
                        : "text-secondary-600 hover:bg-secondary-50/50"
                    }`}
                  >
                    <span className={`p-1.5 rounded-lg transition-colors duration-300 ${
                      activeCategory === category.id ? "bg-primary-100" : "bg-secondary-50"
                    }`}>
                      <Icon name={category.icon} size={18} className="text-primary-600" />
                    </span>
                    <span className="font-medium text-sm">{category.name}</span>
                    <div
                      className="transition-transform duration-300"
                      style={{ transform: activeCategory === category.id ? 'rotate(180deg)' : 'rotate(0deg)' }}
                    >
                      <Icon name="ChevronDown" size={16} />
                    </div>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      </nav>

      {selectedCategory && (
        <div
          className="fixed inset-x-0 z-40"
          style={{ top: navHeight }}
          onMouseEnter={() => setActiveCategory(selectedCategory.id)}
        >
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/10 backdrop-blur-sm opacity-0 animate-fade-in"
            style={{ animationDuration: '300ms' }}
            onClick={() => setActiveCategory(null)}
          />

          {/* Menu Content */}
          <div
            className="absolute inset-x-0 opacity-0 animate-fade-in-up"
            style={{ animationDuration: '300ms' }}
          >
            <div className="max-w-7xl mx-auto px-4">
              <div className="bg-white/95 backdrop-blur-md rounded-b-2xl shadow-xl border-x border-b border-border/10 overflow-hidden">
                <div className="grid grid-cols-12 divide-x divide-border/5">
                  {/* Subcategories */}
                  <div className="col-span-8 p-6">
                    <div className="grid grid-cols-2 gap-4">
                      {selectedCategory.subcategories.map((subcategory, idx) => (
                        <div 
                          key={subcategory.name}
                          className="opacity-0 animate-fade-in-up"
                          style={{ animationDelay: `${idx * 50}ms`, animationDuration: '300ms' }}
                        >
                          <Link
                            href={subcategory.path}
                            onClick={() => setActiveCategory(null)}
                            className="group flex items-start gap-4 p-4 rounded-xl transition-all duration-300 hover:bg-primary-50/50"
                          >
                            <div className="w-12 h-12 rounded-xl bg-secondary-50 flex items-center justify-center group-hover:bg-white transition-colors duration-300">
                              <div className="group-hover:scale-110 transition-transform duration-300">
                                <Icon name={selectedCategory.icon} size={24} className="text-primary-600" />
                              </div>
                            </div>
                            <div>
                              <h3 className="font-bold text-gray-900 group-hover:text-primary-700 transition-colors duration-300">
                                {subcategory.name}
                              </h3>
                              <p className="text-sm text-gray-500 mt-1">مشاهده محصولات</p>
                            </div>
                          </Link>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Featured Section */}
                  <div
                    className="col-span-4 bg-gradient-to-br from-primary-50/50 to-accent-50/50 p-6 opacity-0 animate-fade-in"
                    style={{ animationDelay: '100ms', animationDuration: '300ms' }}
                  >
                    <div className="text-center">
                      <div
                        className="w-16 h-16 mx-auto mb-4 rounded-xl bg-white/80 shadow-sm flex items-center justify-center animate-wiggle"
                        style={{ animationDelay: '300ms' }}
                      >
                        <Icon name={selectedCategory.icon} size={32} className="text-primary-600" />
                      </div>
                      <h3 className="text-xl font-bold text-primary-900 mb-2">
                        {selectedCategory.name}
                      </h3>
                      <p className="text-sm text-secondary-600 mb-6">
                        مشاهده تمام محصولات این دسته‌بندی
                      </p>
                      <Link
                        href={`/products?category=${selectedCategory.id}`}
                        onClick={() => setActiveCategory(null)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-primary-700 font-medium shadow-sm hover:shadow-md transition-all duration-300 hover:scale-105"
                      >
                        <span>مشاهده همه محصولات</span>
                        <Icon name="ArrowLeft" size={18} />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NavigationMenu;