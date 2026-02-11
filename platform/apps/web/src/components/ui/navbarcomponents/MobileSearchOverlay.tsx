"use client";

import React, { memo, useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Icon from "@/components/AppIcon";

interface Suggestion {
  type: "product" | "category";
  label: string;
  icon: string;
  image?: string;
}

interface MobileSearchOverlayProps {
  searchOpen: boolean;
  setSearchOpen: (value: boolean) => void;
}

const prefersReducedMotion =
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const demoSuggestions: Suggestion[] = [
  { type: "product", label: "ظرف درب دار بزرگ", icon: "Package", image: "/demo/box1.jpg" },
  { type: "category", label: "ظروف پلاستیکی", icon: "Box", image: "" },
  { type: "product", label: "آبکش بزرگ", icon: "Package", image: "/demo/abkesh.jpg" },
  { type: "category", label: "کیسه فریزر", icon: "Bag", image: "" },
];

const MobileSearchOverlay: React.FC<MobileSearchOverlayProps> = memo(
  ({ searchOpen, setSearchOpen }) => {
    MobileSearchOverlay.displayName = 'MobileSearchOverlay';
    const router = useRouter();
    const inputRef = useRef<HTMLInputElement>(null);
    const animationTransition = prefersReducedMotion ? { duration: 0.1 } : { duration: 0.3 };
    const [searchValue, setSearchValue] = useState("");
    const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
    const [selectedIndex, setSelectedIndex] = useState(-1);

    useEffect(() => {
      if (searchValue.length > 1) {
        const timer = setTimeout(() => {
          const filtered = demoSuggestions.filter((sugg) => sugg.label.includes(searchValue));
          setSuggestions(filtered);
          setSelectedIndex(-1);
        }, 200);
        return () => clearTimeout(timer);
      } else {
        setSuggestions([]);
      }
    }, [searchValue]);

    useEffect(() => {
      if (searchOpen && inputRef.current) {
        inputRef.current.focus();
      }
    }, [searchOpen]);

    const handleClickOutside = useCallback(
      (e: MouseEvent) => {
        if (e.target instanceof Element && e.target.closest(".mobile-search-overlay-container")) return;
        setSearchOpen(false);
      },
      [setSearchOpen]
    );

    const handleSuggestionClick = useCallback(
      (sugg: Suggestion) => {
        setSearchOpen(false);
        setSearchValue("");
        if (sugg.type === "product") {
          router.push(`/product/${sugg.label.replace(/\s/g, "-")}`);
        } else if (sugg.type === "category") {
          router.push(`/products?cat=${encodeURIComponent(sugg.label)}`);
        }
      },
      [router, setSearchOpen]
    );

    const handleKeyDown = useCallback(
      (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          setSearchOpen(false);
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          setSelectedIndex((i) => (i + 1) % suggestions.length);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          setSelectedIndex((i) => (i - 1 + suggestions.length) % suggestions.length);
        } else if (e.key === "Enter" && selectedIndex > -1) {
          e.preventDefault();
          handleSuggestionClick(suggestions[selectedIndex]);
        }
      },
      [setSearchOpen, selectedIndex, suggestions, handleSuggestionClick]
    );

    const handleReactKeyDown = useCallback(
      (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Escape") {
          setSearchOpen(false);
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          setSelectedIndex((i) => (i + 1) % suggestions.length);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          setSelectedIndex((i) => (i - 1 + suggestions.length) % suggestions.length);
        } else if (e.key === "Enter" && selectedIndex > -1) {
          e.preventDefault();
          handleSuggestionClick(suggestions[selectedIndex]);
        }
      },
      [setSearchOpen, selectedIndex, suggestions, handleSuggestionClick]
    );

    useEffect(() => {
      if (searchOpen) {
        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("keydown", handleKeyDown);
        document.body.style.overflow = "hidden";
        return () => {
          document.removeEventListener("mousedown", handleClickOutside);
          document.removeEventListener("keydown", handleKeyDown);
          document.body.style.overflow = "unset";
        };
      }
    }, [searchOpen, handleClickOutside, handleKeyDown]);

    const handleSearchSubmit = useCallback(
      (e: React.FormEvent) => {
        e.preventDefault();
        if (suggestions.length === 1) handleSuggestionClick(suggestions[0]);
        else if (searchValue.trim()) router.push(`/search?q=${encodeURIComponent(searchValue)}`);
        setSearchOpen(false);
        setSearchValue("");
      },
      [suggestions, searchValue, router, setSearchOpen, handleSuggestionClick]
    );

    return (
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            key="mobile-search-overlay"
            initial={{ opacity: 0, y: -100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -100 }}
            transition={animationTransition}
            className="fixed inset-0 z-[1000] bg-white dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col items-center pt-4 px-4 mobile-search-overlay-container"
          >
            <div className="w-full max-w-md flex items-center bg-gray-200 dark:bg-gray-800 rounded-lg h-11 px-2 relative shadow-sm">
              <button
                type="button"
                className="p-2 rounded-full text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-700 transition-colors ml-1"
                onClick={() => setSearchOpen(false)}
                aria-label="بستن جستجو"
              >
                <Icon name="ArrowRight" size={24} />
              </button>
              <form onSubmit={handleSearchSubmit} className="flex-grow flex items-center relative">
                <Icon
                  name="Search"
                  size={20}
                  className="text-gray-500 dark:text-gray-400 absolute right-3"
                />
                <input
                  ref={inputRef}
                  type="text"
                  placeholder="جستجو در دیجی‌کالا..."
                  className="w-full h-9 bg-gray-200 dark:bg-gray-800 text-gray-900 dark:text-gray-200 placeholder-gray-500 dark:placeholder-gray-500 rounded-lg outline-none pr-12 pl-4 text-base font-medium"
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  onKeyDown={handleReactKeyDown}
                  autoFocus
                />
                <button
                  type="button"
                  className="absolute right-0 top-1/2 -translate-y-1/2 p-2 rounded-full hover:bg-gray-300 dark:hover:bg-gray-700 transition-colors hidden sm:block"
                >
                  <Image src="/demo/camera-icon.png" alt="Scan" className="w-5 h-5" width={20} height={20} />
                </button>
                {searchValue && (
                  <button
                    type="button"
                    className="absolute left-3 p-1 rounded-full hover:bg-gray-300 dark:hover:bg-gray-700 transition-colors"
                    onClick={() => setSearchValue("")}
                    aria-label="پاک کردن"
                  >
                    <Icon name="X" size={18} className="text-gray-500 dark:text-gray-400" />
                  </button>
                )}
              </form>
            </div>
            <div className="w-full max-w-md mt-4">
              <AnimatePresence>
                {suggestions.length > 0 && (
                  <motion.ul
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={animationTransition}
                    className="bg-white dark:bg-gray-800 rounded-lg shadow-lg z-50 px-2 py-1 space-y-1 max-h-[calc(100vh-140px)] overflow-auto"
                  >
                    {suggestions.map((sugg, idx) => (
                      <li
                        key={sugg.label}
                        className={`flex items-center gap-3 p-2 rounded-md cursor-pointer transition-colors ${
                          selectedIndex === idx
                            ? "bg-blue-100 dark:bg-gray-700"
                            : "hover:bg-blue-50 dark:hover:bg-gray-700"
                        }`}
                        onClick={() => handleSuggestionClick(sugg)}
                        onMouseEnter={() => setSelectedIndex(idx)}
                      >
                        {sugg.image && (
                          <Image
                            src={sugg.image}
                            alt=""
                            className="w-8 h-8 rounded-md object-cover bg-gray-100 dark:bg-gray-700 border border-gray-200 dark:border-gray-600"
                            width={32}
                            height={32}
                          />
                        )}
                        {!sugg.image && (
                          <Icon
                            name={sugg.icon}
                            size={20}
                            className="text-blue-500 dark:text-blue-400"
                          />
                        )}
                        <span className="font-semibold text-base text-gray-900 dark:text-gray-200">
                          {sugg.label}
                        </span>
                      </li>
                    ))}
                  </motion.ul>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    );
  }
);

export default MobileSearchOverlay;