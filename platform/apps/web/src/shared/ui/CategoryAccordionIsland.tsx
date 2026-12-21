// src/shared/ui/CategoryAccordionIsland.tsx
//
// Connected L1 accordion row for Sara Studio's unified category list.
// Uses hairline dividers, warm linen/espresso tokens, and sage active highlights (zero purple).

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
  onSelectSlug?: (slug: string) => void;
}) {
  return (
    <section
      className={`overflow-hidden transition-colors duration-150 ${
        open
          ? "bg-[var(--bg-accent-soft)]/55"
          : "bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-muted)]/60"
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="w-full flex items-center gap-2 px-3.5 py-3 text-start transition-colors duration-150 enabled:active:opacity-80"
      >
        <span className="flex-1 min-w-0 flex items-center gap-2">
          <span className="font-semibold text-[13px] sm:text-sm text-[var(--text-primary)] truncate">
            {l1.title}
          </span>
          {l1.children.length > 0 && (
            <span className="shrink-0 text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
              ({faNum(l1.children.length, locale)})
            </span>
          )}
        </span>
        <Icon
          name="ChevronDown"
          size={16}
          className={`shrink-0 transition-transform duration-200 ${
            open
              ? "rotate-180 text-[#5B7344] dark:text-[#8CA86E]"
              : "text-[var(--text-muted)]"
          }`}
        />
      </button>
      {open && l1.children.length > 0 && (
        <div className="px-3.5 pb-3 pt-0.5 flex flex-wrap gap-1.5">
          {l1.children.map((l2) => {
            const href = commerceHref(l2 as any, locale);
            const external = isExternalUrl(href);
            const pillClass =
              "rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:border-[#5B7344] dark:hover:border-[#8CA86E] hover:text-[#425531] dark:hover:text-[#A3BC88] enabled:active:scale-[0.96] transition-colors duration-150";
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
