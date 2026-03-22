"use client";

import React, { memo, useCallback, useEffect, useRef, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Icon from "@/components/AppIcon";

// ============================================================================
// Types
// ============================================================================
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

// ============================================================================
// Demo Data
// ============================================================================
const demoSuggestions: Suggestion[] = [
  { type: "product", label: "Gaming Mouse", icon: "Package", image: "/demo/box1.jpg" },
  { type: "category", label: "Gaming Accessories", icon: "Box" },
  { type: "product", label: "Mechanical Keyboard", icon: "Package", image: "/demo/abkesh.jpg" },
  { type: "category", label: "PC Components", icon: "Bag" },
];

// ============================================================================
// Suggestion Item Component (Memoized)
// ============================================================================
const SuggestionItem = memo<{
  suggestion: Suggestion;
  isSelected: boolean;
  onClick: () => void;
  onMouseEnter: () => void;
}>(({ suggestion, isSelected, onClick, onMouseEnter }) => (
  <li
    className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all duration-200 ${
      isSelected
        ? "bg-blue-50 dark:bg-gray-700 scale-[0.98]"
        : "hover:bg-gray-50 dark:hover:bg-gray-800"
    }`}
    onClick={onClick}
    onMouseEnter={onMouseEnter}
  >
    {suggestion.image ? (
      <div className="relative w-10 h-10 flex-shrink-0 rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-700">
        <Image
          src={suggestion.image}
          alt=""
          fill
          className="object-cover"
          sizes="40px"
        />
      </div>
    ) : (
      <div className="w-10 h-10 flex-shrink-0 rounded-lg bg-blue-50 dark:bg-gray-700 flex items-center justify-center">
        <Icon
          name={suggestion.icon}
          size={20}
          className="text-blue-500 dark:text-blue-400"
        />
      </div>
    )}

    <div className="flex-1 min-w-0">
      <p className="font-medium text-sm text-gray-900 dark:text-gray-100 truncate">
        {suggestion.label}
      </p>
      <p className="text-xs text-gray-500 dark:text-gray-400">
        {suggestion.type === "product" ? "Product" : "Category"}
      </p>
    </div>

    <Icon
      name="ArrowLeft"
      size={18}
      className="text-gray-400 dark:text-gray-500 flex-shrink-0"
    />
  </li>
));
SuggestionItem.displayName = "SuggestionItem";

// ============================================================================
// Main Component
// ============================================================================
const MobileSearchOverlay: React.FC<MobileSearchOverlayProps> = memo(
  ({ searchOpen, setSearchOpen }) => {
    const router = useRouter();
    const inputRef = useRef<HTMLInputElement>(null);
    const overlayRef = useRef<HTMLDivElement>(null);

    const [searchValue, setSearchValue] = useState("");
    const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
    const [selectedIndex, setSelectedIndex] = useState(-1);

    // Filter suggestions with debounce
    useEffect(() => {
      if (searchValue.length > 1) {
        const timer = setTimeout(() => {
          const filtered = demoSuggestions.filter((sugg) =>
            sugg.label.toLowerCase().includes(searchValue.toLowerCase())
          );
          setSuggestions(filtered);
          setSelectedIndex(-1);
        }, 200);

        return () => clearTimeout(timer);
      } else {
        setSuggestions([]);
        setSelectedIndex(-1);
      }
    }, [searchValue]);

    // Auto-focus input when overlay opens
    useEffect(() => {
      if (searchOpen && inputRef.current) {
        setTimeout(() => inputRef.current?.focus(), 100);
      }
    }, [searchOpen]);

    // Lock body scroll while overlay is open
    useEffect(() => {
      if (searchOpen) {
        document.body.style.overflow = "hidden";
        return () => {
          document.body.style.overflow = "";
        };
      }
    }, [searchOpen]);

    // Close overlay and reset state
    const closeOverlay = useCallback(() => {
      setSearchOpen(false);
      setSearchValue("");
      setSuggestions([]);
      setSelectedIndex(-1);
    }, [setSearchOpen]);

    // Handle suggestion click
    const handleSuggestionClick = useCallback(
      (sugg: Suggestion) => {
        closeOverlay();

        if (sugg.type === "product") {
          router.push(`/product/${sugg.label.replace(/\s/g, "-")}`);
        } else {
          router.push(`/products?cat=${encodeURIComponent(sugg.label)}`);
        }
      },
      [router, closeOverlay]
    );

    // Keyboard navigation handler
    const handleKeyDown = useCallback(
      (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Escape") {
          closeOverlay();
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          setSelectedIndex((i) =>
            suggestions.length > 0 ? (i + 1) % suggestions.length : -1
          );
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          setSelectedIndex((i) =>
            suggestions.length > 0
              ? (i - 1 + suggestions.length) % suggestions.length
              : -1
          );
        } else if (e.key === "Enter") {
          e.preventDefault();

          if (selectedIndex > -1 && suggestions[selectedIndex]) {
            handleSuggestionClick(suggestions[selectedIndex]);
          } else if (searchValue.trim()) {
            router.push(`/search?q=${encodeURIComponent(searchValue)}`);
            closeOverlay();
          }
        }
      },
      [closeOverlay, selectedIndex, suggestions, searchValue, router, handleSuggestionClick]
    );

    // Form submit handler
    const handleSearchSubmit = useCallback(
      (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        if (selectedIndex > -1 && suggestions[selectedIndex]) {
          handleSuggestionClick(suggestions[selectedIndex]);
        } else if (searchValue.trim()) {
          router.push(`/search?q=${encodeURIComponent(searchValue)}`);
          closeOverlay();
        }
      },
      [selectedIndex, suggestions, searchValue, router, closeOverlay, handleSuggestionClick]
    );

    // Empty state renderer
    const emptyState = useMemo(() => {
      if (!searchValue) {
        return (
          <div className="text-center py-12 px-4">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
              <Icon name="Search" size={32} className="text-gray-400 dark:text-gray-500" />
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Search for a product or category
            </p>
          </div>
        );
      }

      if (searchValue.length > 1 && suggestions.length === 0) {
        return (
          <div className="text-center py-12 px-4">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
              <Icon name="SearchX" size={32} className="text-gray-400 dark:text-gray-500" />
            </div>

            <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              No results found
            </p>

            <p className="text-xs text-gray-500 dark:text-gray-400">
              Try searching with different keywords
            </p>
          </div>
        );
      }

      return null;
    }, [searchValue, suggestions.length]);

    if (!searchOpen) return null;

    return (
      <div
        ref={overlayRef}
        className="fixed inset-0 z-[9999] bg-white dark:bg-gray-950 flex flex-col animate-slide-up"
        style={{ touchAction: "none" }}
      >
        {/* Header */}
        <div className="flex-shrink-0 border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950">
          <div className="px-4 py-3">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <button
                type="button"
                className="flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors active:scale-95"
                onClick={closeOverlay}
                aria-label="Close search"
              >
                <Icon name="ArrowRight" size={24} />
              </button>

              <div className="flex-1 relative">
                <Icon
                  name="Search"
                  size={20}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 pointer-events-none"
                />

                <input
                  ref={inputRef}
                  type="text"
                  placeholder="Search..."
                  className="w-full h-11 bg-gray-100 dark:bg-gray-900 text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-500 rounded-xl outline-none pr-11 pl-11 text-sm font-medium transition-colors focus:bg-gray-200 dark:focus:bg-gray-800"
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck="false"
                />

                {searchValue && (
                  <button
                    type="button"
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors active:scale-95"
                    onClick={() => setSearchValue("")}
                    aria-label="Clear search"
                  >
                    <Icon
                      name="X"
                      size={16}
                      className="text-gray-500 dark:text-gray-400"
                    />
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          {suggestions.length > 0 ? (
            <ul className="px-4 py-2 space-y-1">
              {suggestions.map((sugg, idx) => (
                <SuggestionItem
                  key={`${sugg.type}-${sugg.label}`}
                  suggestion={sugg}
                  isSelected={selectedIndex === idx}
                  onClick={() => handleSuggestionClick(sugg)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                />
              ))}
            </ul>
          ) : (
            emptyState
          )}
        </div>
      </div>
    );
  }
);

MobileSearchOverlay.displayName = "MobileSearchOverlay";

export default MobileSearchOverlay;