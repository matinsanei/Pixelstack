// (main)/categories/components/CategoriesExplorer.tsx
//
// Single-page category flow — NO route navigation:
//   browse: sticky rail + L0 sections (L1 accordions, leaf rows).
//   focus:  rail fades out, selected node's children cards + product grid
//           fade in, with back + view-all-products actions.
// All data arrives backend-enriched + cached (layout philosophy) — the only
// client call is one GET /api/category-tree/:slug per selection.

"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Icon from "@/shared/ui/AppIcon";
import api from "@/services/api";
import type {
  CategoryL0,
  CategoryL1,
  CategoryNodeDetail,
} from "@/shared/types/category";
import CategoryAccordionIsland from "@/shared/ui/CategoryAccordionIsland";
import HubProductGrid from "./HubProductGrid";
import {
  commerceHref,
  strapiMediaUrl,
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
  const firstL1 = tree[0]?.children[0]?.slug ?? null;
  const [openKey, setOpenKey] = useState<string | null>(
    firstL1 ? `${tree[0].slug}:${firstL1}` : null,
  );
  const [activeSlug, setActiveSlug] = useState<string | null>(
    tree[0]?.slug ?? null,
  );
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [node, setNode] = useState<CategoryNodeDetail | null>(null);
  const [nodeLoading, setNodeLoading] = useState(false);
  const railRef = useRef<HTMLElement>(null);

  // ── Scroll-spy (browse mode) ──
  useEffect(() => {
    if (selectedSlug) return;
    const sections = Array.from(
      document.querySelectorAll<HTMLElement>("[data-l0-section]"),
    );
    if (sections.length === 0 || typeof IntersectionObserver === "undefined") {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSlug(entry.target.getAttribute("data-l0-section"));
          }
        }
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: 0 },
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [selectedSlug]);

  // ── Auto-scroll the rail so the active item stays visible ──
  useEffect(() => {
    const container = railRef.current;
    if (!activeSlug || !container) return;
    const el = container.querySelector<HTMLElement>(
      `[data-rail-item="${CSS.escape(activeSlug)}"]`,
    );
    if (!el) return;
    const target =
      el.offsetTop - container.clientHeight / 2 + el.clientHeight / 2;
    container.scrollTo({ top: Math.max(target, 0), behavior: "smooth" });
  }, [activeSlug]);

  const select = useCallback(async (slug: string) => {
    setSelectedSlug(slug);
    setNode(null);
    setNodeLoading(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
    try {
      const res = await api.get<CategoryNodeDetail>(
        `/api/category-tree/${encodeURIComponent(slug)}`,
      );
      setNode(res.data ?? null);
    } catch {
      setNode(null);
    } finally {
      setNodeLoading(false);
    }
  }, []);

  const back = useCallback(() => {
    setSelectedSlug(null);
    setNode(null);
  }, []);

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

  // ═══════════ FOCUS MODE — grid of the selected node ═══════════
  if (selectedSlug) {
    // New backend serves node.products; old backend only has page.featured —
    // map featured into tiles so the grid works during rollout.
    const gridProducts =
      node && (node.products ?? []).length > 0
        ? (node.products ?? [])
        : (node?.page?.featured || []).map((p) => ({
            id: String(p.id),
            name: p.name,
            slug: p.slug,
            price: p.pricing?.priceRange?.start?.gross?.amount ?? 0,
            currency:
              p.pricing?.priceRange?.start?.gross?.currency ?? null,
            image: p.thumbnail?.url ?? null,
          }));
    return (
      <div key={`focus-${selectedSlug}`} className="view-enter flex flex-col gap-4 min-w-0 pb-8">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={back}
            className="flex items-center gap-1.5 rounded-full bg-white dark:bg-[#14161f] border border-gray-200 dark:border-white/10 px-4 py-2 text-sm font-bold text-gray-700 dark:text-gray-200 hover:border-[#7c3aed] hover:text-[#7c3aed] transition-colors"
          >
            <Icon name="ArrowRight" size={15} className="rtl:rotate-180" />
            {t("backToCategories")}
          </button>
          <h2 className="flex-1 min-w-0 truncate text-base sm:text-lg font-extrabold text-gray-900 dark:text-white">
            {node?.title ?? ""}
          </h2>
        </div>

        {nodeLoading && <FocusSkeleton />}

        {!nodeLoading && node && (
          <>
            {node.children.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {node.children.map((child) => {
                  const iconUrl = strapiMediaUrl(child.icon?.url);
                  const count =
                    child.children.length > 0
                      ? child.children.length
                      : (child as CategoryL1).productCount ?? 0;
                  return (
                    <button
                      key={child.id}
                      type="button"
                      onClick={() => select(child.slug)}
                      className="group rounded-2xl bg-white dark:bg-[#14161f] border border-gray-100 dark:border-white/5 shadow-sm hover:shadow-lg hover:-translate-y-0.5 hover:border-[#7c3aed]/40 transition-all duration-300 p-3.5 flex flex-col items-center gap-2 text-center"
                    >
                      {iconUrl ? (
                        <span className="relative w-12 h-12 rounded-2xl overflow-hidden bg-purple-50 dark:bg-white/5">
                          <Image
                            src={iconUrl}
                            alt=""
                            fill
                            className="object-cover transition-transform duration-300 group-hover:scale-110"
                            sizes="48px"
                            unoptimized
                          />
                        </span>
                      ) : (
                        <span className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#7c3aed] to-[#4c1d95] text-white grid place-items-center text-lg font-extrabold">
                          {child.title.slice(0, 1)}
                        </span>
                      )}
                      <span className="font-bold text-[13px] sm:text-sm text-gray-800 dark:text-gray-100 leading-tight line-clamp-2">
                        {child.title}
                      </span>
                      {count > 0 && (
                        <span className="text-[11px] font-semibold text-gray-400 dark:text-gray-500">
                          {faNum(count, locale)} {t("groupUnit")}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {gridProducts.length > 0 && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-sm sm:text-base font-extrabold text-gray-900 dark:text-white">
                    {t("products")}
                  </h3>
                  {(node?.totalProducts ?? 0) > 0 && (
                    <span className="text-[11px] sm:text-xs font-bold text-[#7c3aed] dark:text-purple-300 bg-[#7c3aed]/10 dark:bg-[#7c3aed]/20 rounded-full px-2.5 py-1">
                      {faNum(node!.totalProducts, locale)} {t("viewProducts")}
                    </span>
                  )}
                </div>
                <HubProductGrid products={gridProducts} locale={locale} />
              </div>
            )}

            {node.saleor && (
              <div className="flex justify-center pt-1">
                <Link
                  href={commerceHref(node as any, locale)}
                  className="rounded-full bg-[#7c3aed] hover:bg-[#6d28d9] text-white text-sm font-bold px-8 py-2.5 shadow-lg shadow-purple-500/25 transition-colors"
                >
                  {t("viewAll")} {t("products")}
                </Link>
              </div>
            )}
          </>
        )}

        {!nodeLoading && !node && (
          <p className="text-center text-sm text-gray-400 dark:text-gray-500 py-10">
            {t("noSubgroups")}
          </p>
        )}
      </div>
    );
  }

  // ═══════════ BROWSE MODE — rail + sections ═══════════
  return (
    <div
      key="browse"
      className="view-enter grid grid-cols-[76px_1fr] lg:grid-cols-[104px_1fr] gap-3 lg:gap-6"
    >
      {/* ── Rail ── */}
      <aside aria-label="categories">
        <nav
          ref={railRef}
          className="sticky top-16 lg:top-24 flex flex-col gap-1.5 max-h-[calc(100vh-6rem)] lg:max-h-[calc(100vh-8rem)] overflow-y-auto no-scrollbar pb-6 p-0.5"
        >
          {tree.map((l0) => {
            const active = l0.slug === activeSlug;
            const iconUrl = strapiMediaUrl(l0.icon?.url);
            return (
              <a
                key={l0.id}
                href={`#l0-${l0.slug}`}
                onClick={() => setActiveSlug(l0.slug)}
                data-rail-item={l0.slug}
                aria-current={active ? "true" : undefined}
                className={`group relative flex flex-col items-center gap-1.5 rounded-2xl px-1 lg:px-2 py-2 lg:py-3 transition-all duration-200 ${
                  active
                    ? "bg-violet-50 dark:bg-violet-500/10 ring-1 ring-violet-300/60 dark:ring-violet-500/30"
                    : "hover:bg-gray-100/60 dark:hover:bg-white/5"
                }`}
              >
                <span
                  className={`absolute top-1/2 -translate-y-1/2 right-0 h-8 w-1 rounded-l-full bg-violet-500 transition-all duration-300 ${
                    active ? "opacity-100 scale-y-100" : "opacity-0 scale-y-50"
                  }`}
                />
                {iconUrl ? (
                  <span
                    className={`relative w-10 h-10 rounded-2xl overflow-hidden transition-all duration-200 ${
                      active
                        ? "ring-2 ring-violet-500 shadow-md shadow-violet-500/30 scale-105"
                        : "ring-1 ring-gray-200/70 dark:ring-white/10 group-hover:ring-violet-300/60"
                    }`}
                  >
                    <Image
                      src={iconUrl}
                      alt=""
                      fill
                      className="object-cover"
                      sizes="40px"
                      unoptimized
                    />
                  </span>
                ) : (
                  <span
                    className={`w-10 h-10 rounded-2xl grid place-items-center text-sm font-extrabold transition-all duration-200 ${
                      active
                        ? "bg-violet-500 text-white shadow-md shadow-violet-500/30 scale-105"
                        : "bg-white dark:bg-[#1e202d] ring-1 ring-gray-200/70 dark:ring-white/10 text-gray-400 dark:text-gray-400 group-hover:text-violet-500"
                    }`}
                  >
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
        </nav>
      </aside>

      {/* ── Sections ── */}
      <div className="flex flex-col gap-6 lg:gap-8 min-w-0 pb-8">
        {sections.map(({ l0, subgroupCount }) => {
          const liveChildren = l0.children.filter(
            (l1) => l1.children.length > 0 || (l1.productCount ?? 0) > 0,
          );
          return (
            <section
              key={l0.id}
              id={`l0-${l0.slug}`}
              data-l0-section={l0.slug}
              className="flex flex-col gap-3 scroll-mt-32 lg:scroll-mt-24"
            >
              {/* L0 header — selects in-page instead of navigating out */}
              <button
                type="button"
                onClick={() => select(l0.slug)}
                className="group relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl px-4 sm:px-5 py-3.5 sm:py-4 bg-gradient-to-l from-violet-50 via-violet-50/40 to-transparent dark:from-violet-500/10 dark:via-violet-500/5 dark:to-transparent ring-1 ring-violet-100 dark:ring-violet-500/20 hover:ring-violet-300 dark:hover:ring-violet-500/40 transition-all duration-300 hover:shadow-md hover:shadow-violet-900/5 text-start"
              >
                <span className="pointer-events-none absolute -top-10 -left-10 h-32 w-32 rounded-full bg-violet-300/20 dark:bg-violet-500/10 blur-2xl" />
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
                <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-500 text-white">
                  <Icon name="ChevronDown" size={16} />
                </span>
              </button>

              {/* ── L1 rows ── */}
              {liveChildren.length > 0 && (
                <div className="flex flex-col gap-2.5">
                  {liveChildren.map((l1) => {
                    const key = `${l0.slug}:${l1.slug}`;
                    // Leaf with products → selectable row (drills to grid).
                    if (l1.children.length === 0) {
                      return (
                        <button
                          key={l1.id}
                          type="button"
                          onClick={() => select(l1.slug)}
                          className="w-full flex items-center gap-2.5 rounded-2xl border border-gray-100 dark:border-white/5 bg-white dark:bg-[#14161f] shadow-sm px-4 py-3.5 text-start hover:border-[#7c3aed]/40 transition-colors"
                        >
                          <span className="flex-1 min-w-0 font-bold text-sm text-gray-900 dark:text-gray-100 truncate">
                            {l1.title}
                          </span>
                          {(l1.productCount ?? 0) > 0 && (
                            <span className="flex-shrink-0 text-[11px] font-semibold text-gray-400 dark:text-gray-500 bg-gray-100 dark:bg-white/5 rounded-full px-2 py-0.5">
                              {faNum(l1.productCount, locale)}
                            </span>
                          )}
                          <Icon
                            name="ChevronDown"
                            size={16}
                            className="flex-shrink-0 text-gray-300 dark:text-gray-600 -rotate-90 rtl:rotate-90"
                          />
                        </button>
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
                        onSelectSlug={select}
                      />
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

function FocusSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-2xl bg-white dark:bg-[#14161f] border border-gray-100 dark:border-white/5 overflow-hidden animate-pulse"
          >
            <div className="w-full aspect-square bg-gray-100 dark:bg-white/5" />
            <div className="p-3 flex flex-col gap-2">
              <div className="h-3 rounded bg-gray-100 dark:bg-white/5 w-4/5" />
              <div className="h-3 rounded bg-gray-100 dark:bg-white/5 w-3/5" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
