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
    <div className="grid grid-cols-[76px_1fr] lg:grid-cols-[104px_1fr] gap-3 lg:gap-6">
      {/* ── Rail: native nested scroll (rail first, page chains at edges) ── */}
      <aside aria-label="categories">
        <div
          data-rail
          className="sticky top-16 lg:top-24 max-h-[calc(100vh-6rem)] lg:max-h-[calc(100vh-8rem)] overflow-y-auto no-scrollbar pb-[30vh] lg:pb-6"
        >
          <div className="flex flex-col gap-1.5">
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
                    // Own the scroll (native anchor jump would race it).
                    e.preventDefault();
                    history.replaceState(null, "", `#l0-${l0.slug}`);
                    toggleExpand(l0.slug);
                  }}
                  aria-current={active ? "true" : undefined}
                  className={`group relative flex flex-col items-center gap-1.5 rounded-2xl px-1 lg:px-2 py-2 lg:py-3 transition-colors duration-200 m-1 ${
                      active
                        ? "bg-violet-50 dark:bg-violet-500/10 ring-1 ring-violet-300/60 dark:ring-violet-500/30"
                        : "hover:bg-gray-100/60 dark:hover:bg-white/5"
                    }`}
                  >
                    <span
                      className={`absolute top-1/2 -translate-y-1/2 right-0 h-8 w-1 rounded-l-full bg-violet-500 transition-opacity duration-300 ${
                        active ? "opacity-100" : "opacity-0"
                      }`}
                    />
                    {iconUrl ? (
                      <span className="relative w-[52px] h-[52px] rounded-2xl overflow-hidden bg-white dark:bg-[#1e202d] ring-1 ring-gray-200/70 dark:ring-white/10">
                        <Image
                          src={iconUrl}
                          alt=""
                          fill
                          className="object-cover"
                          sizes="52px"
                          unoptimized
                        />
                      </span>
                    ) : (
                      <span className="w-[52px] h-[52px] rounded-2xl grid place-items-center text-base font-extrabold bg-white dark:bg-[#1e202d] ring-1 ring-gray-200/70 dark:ring-white/10 text-gray-400">
                        {l0.title.slice(0, 1)}
                      </span>
                    )}
                    <span
                      className={`text-[10.5px] lg:text-[11px] font-semibold text-center leading-tight line-clamp-2 transition-colors ${
                        active
                          ? "text-violet-700 dark:text-violet-300"
                          : "text-gray-500 dark:text-gray-500 group-hover:text-gray-800 dark:group-hover:text-gray-200"
                      }`}
                    >
                      {l0.title}
                    </span>
                  </a>
              );
            })}
          </div>
        </div>
      </aside>

      {/* ── Sections ── */}
      <div className="flex flex-col gap-2 min-w-0 pb-8">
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
              className={`flex flex-col gap-3 scroll-mt-32 lg:scroll-mt-24 rounded-3xl transition-colors duration-200 ${
                expanded
                  ? "bg-white dark:bg-[#14161f] border border-violet-200 dark:border-violet-500/30 shadow-md p-3 sm:p-4"
                  : "bg-transparent border border-transparent p-0"
              }`}
            >
              {/* L0 header — tap toggles the section in place */}
              <button
                type="button"
                onClick={() => toggleExpand(l0.slug)}
                aria-expanded={expanded}
                className="group relative flex items-center justify-between gap-3 rounded-2xl px-4 sm:px-5 py-3.5 sm:py-4 bg-white dark:bg-[#14161f] ring-1 ring-gray-100 dark:ring-white/5 hover:ring-violet-300 dark:hover:ring-violet-500/40 transition-all duration-300 hover:shadow-md text-start w-full"
              >
                <span className="relative flex items-center gap-3 min-w-0">
                  <span className="flex flex-col min-w-0">
                    <span className="truncate text-sm sm:text-base font-bold text-gray-900 dark:text-white">
                      {l0.title}
                    </span>
                    <span className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                      {faNum(subgroupCount, locale)} {t("groupUnit")}
                    </span>
                  </span>
                </span>
                <span
                  className={`relative grid h-8 w-8 shrink-0 place-items-center rounded-full transition-all duration-300 ${
                    expanded
                      ? "bg-violet-500 text-white rotate-180"
                      : "bg-gray-100 dark:bg-[#1e202d] text-gray-400"
                  }`}
                >
                  <Icon name="ChevronDown" size={16} />
                </span>
              </button>

              {/* Extended content: telescopic open/close.
                  grid-rows animation = cheap (no JS measuring, no reflow
                  storms on weak devices). Stays mounted once fetched so
                  reopening is instant. */}
              <div
                className={`grid transition-[grid-template-rows] duration-300 ease-out ${
                  expanded ? "[grid-template-rows:1fr]" : "[grid-template-rows:0fr]"
                }`}
              >
                <div className="overflow-hidden">
                  {(expanded || node !== undefined) && (
                    <div className="flex flex-col gap-3">
                  {loading && <StripSkeleton />}                  {!loading && featured.length > 0 && (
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
                        className="rounded-full border border-violet-300 dark:border-violet-500/40 text-violet-700 dark:text-violet-300 text-xs sm:text-[13px] font-bold px-5 py-2 hover:bg-violet-500 hover:text-white hover:border-violet-500 transition-colors"
                      >
                        {t("viewAll")} {t("products")}
                      </Link>
                    </div>
                  )}

                  {/* ── L1 rows ── */}
                  {liveChildren.length > 0 && (
                    <div className="flex flex-col gap-2.5">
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
                              <span className="flex-1 min-w-0 font-bold text-sm text-gray-900 dark:text-gray-100 truncate">
                                {l1.title}
                              </span>
                              {(l1.productCount ?? 0) > 0 && (
                                <span className="flex-shrink-0 text-[11px] font-semibold text-gray-400 dark:text-gray-500 bg-gray-100 dark:bg-white/5 rounded-full px-2 py-0.5">
                                  {faNum(l1.productCount, locale)}
                                </span>
                              )}
                            </>
                          );
                          return leafHref ? (
                            <Link
                              key={l1.id}
                              href={leafHref}
                              className="w-full flex items-center gap-2.5 rounded-2xl border border-gray-100 dark:border-white/5 bg-white dark:bg-[#1e202d] shadow-sm px-4 py-3.5 hover:border-[#7c3aed]/40 transition-colors"
                            >
                              {leafInner}
                            </Link>
                          ) : (
                            <div
                              key={l1.id}
                              className="w-full flex items-center gap-2.5 rounded-2xl border border-gray-100 dark:border-white/5 bg-white dark:bg-[#1e202d] px-4 py-3.5"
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

/** Mini product card for strips (snap row, explicit heights — never aspect-ratio). */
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
      className="w-28 sm:w-32 flex-shrink-0 snap-start rounded-2xl bg-white dark:bg-[#1e202d] border border-gray-100 dark:border-white/5 shadow-sm overflow-hidden"
    >
      <span className="relative block w-full h-28 sm:h-32 bg-gray-50 dark:bg-white/5">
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
          <span className="absolute inset-0 grid place-items-center text-xl font-extrabold text-gray-200 dark:text-white/10">
            {product.name.slice(0, 1)}
          </span>
        )}
      </span>
      <span className="block p-2">
        <span className="block text-[11px] font-semibold text-gray-700 dark:text-gray-200 truncate">
          {product.name}
        </span>
        <span className="block text-[11px] font-extrabold text-[#7c3aed] dark:text-purple-300 mt-0.5">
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
          className="w-28 sm:w-32 flex-shrink-0 rounded-2xl bg-white dark:bg-[#1e202d] border border-gray-100 dark:border-white/5 overflow-hidden animate-pulse"
        >
          <div className="w-full h-28 sm:h-32 bg-gray-100 dark:bg-white/5" />
          <div className="p-2 flex flex-col gap-1.5">
            <div className="h-2.5 rounded bg-gray-100 dark:bg-white/5 w-4/5" />
            <div className="h-2.5 rounded bg-gray-100 dark:bg-white/5 w-3/5" />
          </div>
        </div>
      ))}
    </div>
  );
}
