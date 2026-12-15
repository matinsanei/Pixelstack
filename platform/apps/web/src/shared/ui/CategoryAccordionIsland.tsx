// src/shared/ui/CategoryAccordionIsland.tsx
//
// Shared L1 accordion island (island architecture — no dividers).
// Pills either link out (commerce) or drill in-page via onSelectSlug.

import NextLink from "next/link";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import Icon from "@/shared/ui/AppIcon";
import type { CategoryL1 } from "@/shared/types/category";
import { commerceHref, isExternalUrl } from "@/shared/utils/category-tree";

const faNum = (n: number, locale: string) => n.toLocaleString(locale);

function splitLocalePrefix(href: string): { locale?: string; pathname: string } {
  for (const loc of routing.locales) {
    if (href === `/${loc}`) return { locale: loc, pathname: "/" };
    if (href.startsWith(`/${loc}/`)) return { locale: loc, pathname: href.slice(loc.length + 1) };
    if (href.startsWith(`/${loc}?`) || href.startsWith(`/${loc}#`)) {
      return { locale: loc, pathname: `/${href.slice(loc.length + 1)}` };
    }
  }
  return { pathname: href };
}

export default function CategoryAccordionIsland({
  l1,
  locale,
  open,
  onToggle,
  onSelectSlug,
}: {
  l1: CategoryL1;
  locale: string;
  open: boolean;
  onToggle: () => void;
  /** When set, L2 pills drill in-page instead of navigating out. */
  onSelectSlug?: (slug: string) => void;
}) {
  return (
    <section
      className={`rounded-2xl border shadow-sm overflow-hidden transition-colors ${
        open
          ? "bg-white dark:bg-[#1e202d] border-[#7c3aed]/40 shadow-md shadow-sm"
          : "bg-white dark:bg-[#14161f] border-gray-100 dark:border-white/5"
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="w-full flex items-center gap-2 p-4 text-start"
      >
        <span className="flex-1 min-w-0 flex items-center gap-2">
          <span className="font-bold text-sm text-gray-900 dark:text-gray-100 truncate">
            {l1.title}
          </span>
          {l1.children.length > 0 && (
            <span className="flex-shrink-0 text-[11px] font-semibold text-gray-400 dark:text-gray-500 bg-gray-100 dark:bg-white/5 rounded-full px-2 py-0.5">
              {faNum(l1.children.length, locale)}
            </span>
          )}
        </span>
        <Icon
          name="ChevronDown"
          size={18}
          className={`flex-shrink-0 transition-transform duration-200 ${
            open ? "rotate-180 text-[#7c3aed]" : "text-gray-300 dark:text-gray-600"
          }`}
        />
      </button>
      {open && l1.children.length > 0 && (
        <div className="px-3.5 pb-3.5 flex flex-wrap gap-2">
          {l1.children.map((l2) => {
            const href = commerceHref(l2 as any, locale);
            const external = isExternalUrl(href);
            const pillClass =
              "rounded-xl bg-gray-100 dark:bg-white/5 border border-gray-200/50 dark:border-white/5 px-3 py-2 text-[13px] font-semibold text-gray-700 dark:text-gray-200 active:bg-[#7c3aed] active:text-white active:border-[#7c3aed] transition-colors";
            if (onSelectSlug) {
              return (
                <button
                  key={l2.id}
                  type="button"
                  onClick={() => onSelectSlug(l2.slug)}
                  className={pillClass}
                >
                  {l2.title}
                </button>
              );
            }
            if (external) {
              return (
                <a
                  key={l2.id}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={pillClass}
                >
                  {l2.title}
                </a>
              );
            }
            const editorLiteralPath =
              typeof (l2 as { link?: string | null }).link === "string" &&
              (l2 as { link?: string | null }).link!.startsWith("/");
            if (editorLiteralPath) {
              return (
                <NextLink key={l2.id} href={href} className={pillClass}>
                  {l2.title}
                </NextLink>
              );
            }
            const { locale: hrefLocale, pathname } = splitLocalePrefix(href);
            return (
              <Link
                key={l2.id}
                href={pathname}
                {...(hrefLocale ? { locale: hrefLocale } : {})}
                className={pillClass}
              >
                {l2.title}
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
