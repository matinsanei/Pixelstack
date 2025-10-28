"use client";

import React, { memo, useCallback } from "react";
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

interface SearchBarProps {
  searchOpen: boolean;
  setSearchOpen: React.Dispatch<React.SetStateAction<boolean>>;
  searchValue: string;
  setSearchValue: React.Dispatch<React.SetStateAction<string>>;
  selectedIndex: number;
  setSelectedIndex: React.Dispatch<React.SetStateAction<number>>;
  suggestions: Suggestion[];
  setSuggestions: React.Dispatch<React.SetStateAction<Suggestion[]>>;
  inputRef: React.RefObject<HTMLInputElement | null>;
  searchContainerRef: React.RefObject<HTMLFormElement | null>;
}

const prefersReducedMotion =
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const SearchBar: React.FC<SearchBarProps> = memo(
  ({
    searchOpen,
    setSearchOpen,
    searchValue,
    setSearchValue,
    selectedIndex,
    setSelectedIndex,
    suggestions,

    inputRef,
    searchContainerRef,
  }) => {
    const router = useRouter();
    const animationTransition = prefersReducedMotion ? { duration: 0.1 } : { duration: 0.3 };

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
      [router, setSearchOpen, setSearchValue]
    );

    const handleSearchSubmit = useCallback(
      (e: React.FormEvent) => {
        e.preventDefault();
        if (suggestions.length === 1) {
          handleSuggestionClick(suggestions[0]);
        } else if (searchValue.trim()) {
          router.push(`/search?q=${encodeURIComponent(searchValue)}`);
        }
        setSearchOpen(false);
      },
      [suggestions, searchValue, router, setSearchOpen, handleSuggestionClick]
    );

    const handleKeyDown = useCallback(
      (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (!suggestions.length) return;
        if (e.key === "ArrowDown") {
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
      [suggestions, selectedIndex, setSelectedIndex, handleSuggestionClick]
    );

    return (
      <AnimatePresence mode="wait">
        {searchOpen ? (
          <motion.form
            ref={searchContainerRef}
            key="desktop-search"
            onSubmit={handleSearchSubmit}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={animationTransition}
            className="relative w-full max-w-md"
          >
            <div className="relative flex items-center">
              <Icon
                name="Search"
                size={20}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400"
              />
              <input
                ref={inputRef}
                type="text"
                placeholder="جستجو در IgniteStack..."
                className="w-full h-10 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-200 border border-gray-200 dark:border-gray-600 rounded-lg outline-none pl-4 pr-10 text-base font-semibold focus:border-blue-500 transition-colors"
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                onKeyDown={handleKeyDown}
                autoFocus
              />
            </div>
            <AnimatePresence>
              {suggestions.length > 0 && (
                <motion.ul
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={animationTransition}
                  className="absolute right-0 left-0 top-12 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg z-50 px-2 py-1 space-y-1 max-h-60 overflow-auto"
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
                          width={32}
                          height={32}
                          className="w-8 h-8 rounded-md object-cover bg-white border border-gray-200 dark:border-gray-600"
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
          </motion.form>
        ) : (
          <motion.button
            key="desktop-search-trigger"
            onClick={() => setSearchOpen(true)}
            className="hidden md:flex items-center justify-start w-full max-w-md px-4 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:border-blue-400 hover:shadow-sm transition-colors"
            aria-label="جستجو"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={animationTransition}
          >
            <Icon name="Search" size={20} className="ml-2" />
            <span className="text-sm font-medium">جستجو در IgniteStack...</span>
          </motion.button>
        )}
      </AnimatePresence>
    );
  }
);

SearchBar.displayName = "SearchBar";

export default SearchBar;