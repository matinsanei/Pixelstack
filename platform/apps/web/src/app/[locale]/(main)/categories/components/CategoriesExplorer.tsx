// (main)/categories/components/CategoriesExplorer.tsx
//
// Single-page category flow — NO route navigation, NO gradients:
//   browse: sticky rail (scroll-spy) + L0 sections.
//   tap an L0 header → section extends (translate/scale) and reveals its
//   featured product cards inline + L1 accordions.
// All product data arrives backend-enriched + cached (layout philosophy).

"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Icon from "@/shared/ui/AppIcon";
import api from "@/services/api";
import { formatMoney } from "@/lib/format-money";
import { productHref } from "@/shared/utils/product-url";
import type {
  CategoryL0,
  CategoryL1,
  CategoryNodeDetail,
} from "@/shared/types/category";
import CategoryAccordionIsland from "@/shared/ui/CategoryAccordionIsland";
import {
  commerceHref,
  pickMedia,
} from "@/shared/utils/category-tree";

const faNum = (n: number, locale: string) => n.toLocaleString(locale);

/** An L1 is dead weight when it has no children AND no products. */
function isLiveL1(l1: CategoryL1): boolean {
  return l1.children.length > 0 || (l1.productCount ?? 0) > 0;
}

export default function CategoriesExplorer({
  tree,
  locale,
}: {
  tree: CategoryL0[];
  locale: string;
}) {
  const t = useTranslations("categories");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [activeSlug, setActiveSlug] = useState<string | null>(
    tree[0]?.slug ?? null,
  );
  const [nodes, setNodes] = useState<Record<string, CategoryNodeDetail | null>>(
    {},
  );
  const [loadingSlug, setLoadingSlug] = useState<string | null>(null);
  // Single expanded section (telescopic) — default: first L0.
  const [expandedSlug, setExpandedSlug] = useState<string | null>(
    tree[0]?.slug ?? null,
  );
  // Native rail scroll (no Swiper): wheel over the rail scrolls the rail
  // first, the page chains at the edges — the natural nested-scroll feel.
  const pillRefs = useRef(new Map<string, HTMLAnchorElement>());
  // While a programmatic scroll is in flight, the spy must stay quiet —
  // otherwise observer callbacks ↔ scrolls chase each other (jitter).
  const spyLockedUntil = useRef(0);
  // Guards overlapping settle-scrolls on rapid taps (only latest wins).
  const scrollToken = useRef(0);

  const fetchedRef = useRef<Set<string>>(new Set());

  // Fetch-once per slug (backend-cached). Never toggles visibility.
  const ensureNode = async (slug: string) => {
    if (fetchedRef.current.has(slug)) return;
    fetchedRef.current.add(slug);
    setLoadingSlug(slug);
    try {
      const res = await api.get<CategoryNodeDetail>(
        `/api/category-tree/${encodeURIComponent(slug)}`,
      );
      setNodes((prev) => ({ ...prev, [slug]: res.data ?? null }));
    } catch {
      setNodes((prev) => ({ ...prev, [slug]: null }));
    } finally {
      setLoadingSlug((cur) => (cur === slug ? null : cur));
    }
  };

  // ── Scroll-spy: highlight + rail-follow ONLY. Expansion is always
  // explicit (tap) — auto-expanding on scroll yanks layout (jank) and
  // fires a fetch storm across 21 sections on weak devices.
  useEffect(() => {
    const sections = Array.from(
      document.querySelectorAll<HTMLElement>("[data-l0-section]"),
    );
    if (sections.length === 0 || typeof IntersectionObserver === "undefined") {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (Date.now() < spyLockedUntil.current) return;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const slug = entry.target.getAttribute("data-l0-section");
            if (!slug) continue;
            setActiveSlug(slug);
          }
        }
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: 0 },
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Keep the active rail pill visible ──
  // rail.scrollTo (NOT scrollIntoView, which would yank the PAGE) —
  // centers the pill inside the rail only.
  useEffect(() => {
    if (!activeSlug) return;
    const rail = document.querySelector<HTMLElement>("[data-rail]");
    const pill = pillRefs.current.get(activeSlug);
    if (rail && pill && rail.contains(pill)) {
      rail.scrollTo({
        top: pill.offsetTop - rail.clientHeight / 2 + pill.clientHeight / 2,
        behavior: "smooth",
      });
    }
  }, [activeSlug, tree]);

  // ── Deep-link robustness ──
  useEffect(() => {
    const scrollToHash = () => {
      const hash = window.location.hash?.slice(1);
      if (!hash?.startsWith("l0-")) return;
      const slug = hash.slice(3);
      setActiveSlug(slug);
      setExpandedSlug(slug);
      void ensureNode(slug);
      setTimeout(() => {
        document
          .getElementById(hash)
          ?.scrollIntoView({ behavior: "auto", block: "start" });
      }, 350);
    };
    scrollToHash();
    window.addEventListener("hashchange", scrollToHash);
    return () => window.removeEventListener("hashchange", scrollToHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Explicit toggle (rail / header tap): exactly one open at a time.
  // SINGLE settle-scroll AFTER the 300ms telescopic animation, so the
  // target position is final — no down-then-up bounce. The opening
  // animation itself is the instant tap feedback. Stale timers never
  // fire (token guard).
  const toggleExpand = (slug: string, scroll = true) => {
    spyLockedUntil.current = Date.now() + 1400;
    setExpandedSlug((cur) => (cur === slug ? null : slug));
    setActiveSlug(slug);
    if (scroll) {
      const my = ++scrollToken.current;
      window.setTimeout(() => {
        if (scrollToken.current !== my) return;
        const el = document.getElementById(`l0-${CSS.escape(slug)}`);
        if (!el) return;
        // Explicit 100px offset from viewport top (ignores scroll-margin
        // quirks from nested sticky containers).
        window.scrollTo({
          top: el.getBoundingClientRect().top + window.scrollY - 100,
          behavior: "smooth",
        });
      }, 330);
    }
    void ensureNode(slug);
  };

  const sections = useMemo(
    () =>
      tree.map((l0) => {
        const subgroupCount =
          l0.children.length +
          l0.children.reduce((s, l1) => s + (l1.children?.length || 0), 0);
        return { l0, subgroupCount };
      }),
    [tree],
  );

  if (tree.length === 0) return null;

  return (
    <div className="grid grid-cols-[80px_minmax(0,1fr)] lg:grid-cols-[112px_minmax(0,1fr)] border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
      {/* ── Connected side rail (no floating island gaps) ── */}
      <aside
        aria-label="categories"
        className="border-e border-[var(--border-subtle)] bg-[var(--bg-surface)]"
      >
        <div
          data-rail
          className="sticky top-14 lg:top-16 max-h-[calc(100dvh-3.5rem)] lg:max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain no-scrollbar divide-y divide-[var(--border-subtle)]/50 pb-20 lg:pb-6"
        >
          {tree.map((l0) => {
            const active = l0.slug === activeSlug;
            const iconUrl = pickMedia(l0.icon, 156);
            return (
              <a
                key={l0.id}
                href={`#l0-${l0.slug}`}
                ref={(el) => {
                  if (el) pillRefs.current.set(l0.slug, el);
                  else pillRefs.current.delete(l0.slug);
                }}
                onClick={(e) => {
                  e.preventDefault();
                  history.replaceState(null, "", `#l0-${l0.slug}`);
                  toggleExpand(l0.slug);
                }}
                aria-current={active ? "true" : undefined}
                className={`group relative flex flex-col items-center gap-1.5 px-1.5 lg:px-2.5 py-2.5 lg:py-3 transition-colors duration-150 ${
                  active
                    ? "bg-[var(--bg-canvas)]"
                    : "hover:bg-[var(--bg-surface-muted)]/70"
                }`}
              >
                <span
                  className={`absolute top-0 bottom-0 start-0 w-[3px] bg-[#5B7344] dark:bg-[#8CA86E] transition-opacity duration-150 ${
                    active ? "opacity-100" : "opacity-0"
                  }`}
                />
                {iconUrl ? (
                  <span className="relative w-11 h-11 lg:w-12 lg:h-12 rounded-lg overflow-hidden bg-[var(--bg-canvas)] border border-[var(--border-subtle)]/70">
                    <Image
                      src={iconUrl}
                      alt=""
                      fill
                      className="object-cover"
                      sizes="48px"
                      unoptimized
                    />
                  </span>
                ) : (
                  <span
                    className={`w-11 h-11 lg:w-12 lg:h-12 rounded-lg grid place-items-center text-sm font-bold border transition-colors ${
                      active
                        ? "bg-[var(--bg-accent-soft)] border-[#5B7344]/40 text-[#425531] dark:border-[#8CA86E]/40 dark:text-[#A3BC88]"
                        : "bg-[var(--bg-canvas)] border-[var(--border-subtle)]/60 text-[var(--text-muted)]"
                    }`}
                  >
                    {l0.title.slice(0, 1)}
                  </span>
                )}
                <span
                  className={`text-[10.5px] lg:text-[11px] font-medium text-center leading-tight line-clamp-2 transition-colors ${
                    active
                      ? "text-[#425531] dark:text-[#A3BC88] font-semibold"
                      : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"
                  }`}
                >
                  {l0.title}
                </span>
              </a>
            );
          })}
        </div>
      </aside>

      {/* ── Unified sections list (separated by hairlines, not floating boxes) ── */}
      <div className="divide-y divide-[var(--border-subtle)] min-w-0">
        {sections.map(({ l0, subgroupCount }) => {
          const liveChildren = l0.children.filter(isLiveL1);
          const expanded = expandedSlug === l0.slug;
          const node = nodes[l0.slug] ?? null;
          const loading = loadingSlug === l0.slug;
          const featured = node?.page?.featured ?? [];
          return (
            <section
              key={l0.id}
              id={`l0-${l0.slug}`}
              data-l0-section={l0.slug}
              className={`scroll-mt-24 transition-colors duration-150 ${
                expanded ? "bg-[var(--bg-canvas)]" : "bg-[var(--bg-canvas)]"
              }`}
            >
              {/* L0 header row */}
              <button
                type="button"
                onClick={() => toggleExpand(l0.slug)}
                aria-expanded={expanded}
                className={`group flex items-center justify-between gap-3 px-3.5 sm:px-5 py-3.5 sm:py-4 text-start w-full transition-colors duration-150 ${
                  expanded
                    ? "bg-[var(--bg-accent-soft)]/45 border-b border-[var(--border-subtle)]/70"
                    : "hover:bg-[var(--bg-surface)]/70"
                }`}
              >
                <span className="flex flex-col min-w-0">
                  <span className="truncate text-sm sm:text-base font-bold text-[var(--text-primary)]">
                    {l0.title}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                    {faNum(subgroupCount, locale)} {t("groupUnit")}
                  </span>
                </span>
                <span
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border transition-transform duration-200 ${
                    expanded
                      ? "bg-[#5B7344] border-[#5B7344] text-[#FAF7F2] dark:bg-[#8CA86E] dark:border-[#8CA86E] dark:text-[#172118] rotate-180"
                      : "bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-muted)]"
                  }`}
                >
                  <Icon name="ChevronDown" size={15} />
                </span>
              </button>

              {/* Telescopic content */}
              <div
                className={`grid transition-[grid-template-rows] duration-300 ease-out ${
                  expanded ? "[grid-template-rows:1fr]" : "[grid-template-rows:0fr]"
                }`}
              >
                <div className="overflow-hidden">
                  {(expanded || node !== undefined) && (
                    <div className="flex flex-col gap-3 px-3.5 sm:px-5 py-3.5">
                  {loading && <StripSkeleton />}
                  {!loading && featured.length > 0 && (
                    <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1 snap-x">
                      {featured.map((p) => (
                        <SectionProductCard
                          key={p.id}
                          product={{
                            id: p.id,
                            name: p.name,
                            slug: p.slug,
                            price:
                              p.pricing?.priceRange?.start?.gross?.amount ?? 0,
                            currency:
                              p.pricing?.priceRange?.start?.gross?.currency ??
                              null,
                            image: p.thumbnail?.url ?? null,
                          }}
                          locale={locale}
                        />
                      ))}
                    </div>
                  )}
                  {!loading && node?.saleor && (
                    <div className="flex justify-start">
                      <Link
                        href={commerceHref(node as any, locale)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#5B7344]/40 dark:border-[#8CA86E]/40 text-[#425531] dark:text-[#A3BC88] text-xs font-semibold px-3.5 py-1.5 hover:bg-[#5B7344] hover:text-[#FAF7F2] dark:hover:bg-[#8CA86E] dark:hover:text-[#172118] transition-colors duration-150 enabled:active:scale-[0.96]"
                      >
                        {t("viewAll")} {t("products")}
                      </Link>
                    </div>
                  )}

                  {/* Connected L1 rows inside a single bordered frame */}
                  {liveChildren.length > 0 && (
                    <div className="rounded-xl border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)] overflow-hidden bg-[var(--bg-surface)]">
                      {liveChildren.map((l1) => {
                        const key = `${l0.slug}:${l1.slug}`;
                        if (l1.children.length === 0) {
                          const leafHref = l1.saleor
                            ? commerceHref(
                                {
                                  slug: l1.slug,
                                  title: l1.title,
                                  link: l1.link,
                                  saleor: l1.saleor,
                                },
                                locale,
                              )
                            : null;
                          const leafInner = (
                            <>
                              <span className="flex-1 min-w-0 font-semibold text-[13px] sm:text-sm text-[var(--text-primary)] truncate">
                                {l1.title}
                              </span>
                              {(l1.productCount ?? 0) > 0 && (
                                <span className="shrink-0 text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                                  ({faNum(l1.productCount, locale)})
                                </span>
                              )}
                              <Icon name="ChevronLeft" size={14} className="shrink-0 text-[var(--text-muted)] ltr:rotate-180" />
                            </>
                          );
                          return leafHref ? (
                            <Link
                              key={l1.id}
                              href={leafHref}
                              className="w-full flex items-center gap-2 px-3.5 py-3 hover:bg-[var(--bg-surface-muted)]/70 transition-colors duration-150"
                            >
                              {leafInner}
                            </Link>
                          ) : (
                            <div
                              key={l1.id}
                              className="w-full flex items-center gap-2 px-3.5 py-3"
                            >
                              {leafInner}
                            </div>
                          );
                        }
                        return (
                          <CategoryAccordionIsland
                            key={l1.id}
                            l1={l1}
                            locale={locale}
                            open={openKey === key}
                            onToggle={() =>
                              setOpenKey(openKey === key ? null : key)
                            }
                          />
                        );
                      })}
                    </div>
                  )}
                    </div>
                  )}
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** Mini product card for strips (snap row, warm linen/espresso border). */
function SectionProductCard({
  product,
  locale,
}: {
  product: {
    id: string | number;
    name: string;
    slug: string;
    price: number;
    currency?: string | null;
    image?: string | null;
  };
  locale: string;
}) {
  const src = product.image?.trim()
    ? product.image.startsWith("http")
      ? product.image
      : product.image.startsWith("/media")
        ? product.image
        : `/media/${product.image}`
    : undefined;
  return (
    <Link
      href={productHref(product as any, locale) || `/${locale}/product/${product.slug}`}
      className="w-28 sm:w-32 shrink-0 snap-start rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden hover:border-[#5B7344] dark:hover:border-[#8CA86E] transition-colors duration-150"
    >
      <span className="relative block w-full h-28 sm:h-32 bg-[var(--bg-surface-muted)]">
        {src ? (
          <Image
            src={src}
            alt=""
            fill
            className="object-contain p-1.5"
            sizes="128px"
            unoptimized
          />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-lg font-bold text-[var(--text-muted)]/40">
            {product.name.slice(0, 1)}
          </span>
        )}
      </span>
      <span className="block p-2">
        <span className="block text-[11px] font-medium text-[var(--text-primary)] truncate">
          {product.name}
        </span>
        <span className="block text-[11px] font-bold text-[#425531] dark:text-[#A3BC88] mt-0.5 tabular-nums">
          {formatMoney(product.price, product.currency, locale)}
        </span>
      </span>
    </Link>
  );
}

function StripSkeleton() {
  return (
    <div className="flex gap-2.5 overflow-hidden pb-1">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="w-28 sm:w-32 shrink-0 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden animate-pulse"
        >
          <div className="w-full h-28 sm:h-32 bg-[var(--bg-surface-muted)]" />
          <div className="p-2 flex flex-col gap-1.5">
            <div className="h-2.5 rounded bg-[var(--bg-surface-muted)] w-4/5" />
            <div className="h-2.5 rounded bg-[var(--bg-surface-muted)] w-3/5" />
          </div>
        </div>
      ))}
    </div>
  );
}
