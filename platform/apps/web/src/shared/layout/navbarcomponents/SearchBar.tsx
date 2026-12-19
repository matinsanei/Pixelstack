"use client";

import React, { memo, useCallback } from "react";
import { useRouter } from "@/i18n/navigation";
import Image from "next/image";
import Icon from "@/shared/ui/AppIcon";
import { useTranslations } from "next-intl";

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
    const t = useTranslations('common');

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
      <form
        ref={searchContainerRef}
        onSubmit={handleSearchSubmit}
        className="relative w-full max-w-md"
      >
        <div className="group relative flex items-center h-10 rounded-lg bg-alabaster dark:bg-[#221E1B] border border-hairline dark:border-[#3A332C] focus-within:border-forest-ink dark:focus-within:border-ivory transition-colors duration-200 overflow-hidden">
          <button
            type="button"
            onClick={() => {
              setSearchOpen(true);
              inputRef.current?.focus();
            }}
            aria-label={t('search')}
            className="shrink-0 w-10 h-full flex items-center justify-center text-forest-ink/75 dark:text-ivory/75"
          >
            <Icon name="Search" size={17} />
          </button>

          {/* Sara Studio mark sits behind the input when idle and slides aside on focus */}
          <div
            aria-hidden="true"
            dir="ltr"
            className={`pointer-events-none absolute inset-y-0 start-10 flex items-center transition-all duration-300 ease-out ${
              searchOpen || searchValue
                ? "opacity-0 translate-x-6"
                : "opacity-35 translate-x-0"
            }`}
          >
            <Image
              src="/images/sara-logo-forest.png"
              alt=""
              width={68}
              height={22}
              unoptimized
              className="h-5 w-auto object-contain dark:hidden"
            />
            <Image
              src="/images/sara-logo-cream.png"
              alt=""
              width={68}
              height={22}
              unoptimized
              className="h-5 w-auto object-contain hidden dark:block"
            />
          </div>

          <input
            ref={inputRef}
            type="text"
            onFocus={() => setSearchOpen(true)}
            onBlur={() => {
              if (!searchValue.trim()) setSearchOpen(false);
            }}
            placeholder={searchOpen ? t('searchPlaceholder') : ''}
            aria-label={t('searchPlaceholder')}
            className="relative z-10 w-full h-full bg-transparent text-forest-ink dark:text-ivory placeholder:text-muted-olive outline-none pe-3 text-sm font-normal"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            onKeyDown={handleKeyDown}
          />
        </div>
        {searchOpen && suggestions.length > 0 && (
          <ul className="absolute inset-x-0 top-11 bg-alabaster dark:bg-[#221E1B] border border-hairline dark:border-[#3A332C] z-50 divide-y divide-hairline dark:divide-[#3A332C] max-h-60 overflow-auto">
            {suggestions.map((sugg, idx) => (
              <li
                key={sugg.label}
                className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors ${
                  selectedIndex === idx
                    ? "bg-ivory dark:bg-[#2B2722]"
                    : "hover:bg-ivory/60 dark:hover:bg-[#2B2722]/60"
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
                    className="w-8 h-8 object-cover bg-parchment border border-hairline"
                  />
                )}
                {!sugg.image && (
                  <Icon
                    name={sugg.icon}
                    size={16}
                    className="text-forest-ink dark:text-ivory"
                  />
                )}
                <span className="font-normal text-sm text-forest-ink dark:text-ivory">
                  {sugg.label}
                </span>
              </li>
            ))}
          </ul>
        )}
      </form>
    );
  }
);

SearchBar.displayName = "SearchBar";

export default SearchBar;