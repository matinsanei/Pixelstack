// navbarcomponents/CategoryMegaMenu.tsx
//
// Desktop hover mega menu for the "categories" nav entry (Mainheader/NavBar).
// Mobile is intentionally untouched — phones keep the /categories island page.
//
// Data: ONE client fetch of GET /api/category-tree (module-cached, same
// source as the /categories page). L0 previews ship inside the tree, so the
// "tree + products" content needs ZERO extra requests.
// Perf: hover-intent open (120ms) / close (160ms), prefetch on first hover,
// skeleton with fixed min-height (no layout shift), closes on scroll/Escape.

"use client";

import Image from "next/image";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import Icon from "@/shared/ui/AppIcon";
import api from "@/services/api";
import { formatMoney } from "@/lib/format-money";
import { productHref } from "@/shared/utils/product-url";
import type {
  CategoryFeaturedProduct,
  CategoryL0,
  CategoryL1,
  CategoryNodeDetail,
  CategoryTreeResponse,
} from "@/shared/types/category";
import {
  commerceHref,
  pickMedia,
} from "@/shared/utils/category-tree";

// ── Module-level fetch-once cache (survives remounts, shared page-wide) ──
let treeCache: CategoryL0[] | null = null;
let treePromise: Promise<CategoryL0[]> | null = null;
// Editor-curated Strapi featured per L0 (same source as the /categories
// page). Fetched lazily per hovered L0, cached forever this session.
const featuredCache = new Map<string, CategoryFeaturedProduct[]>();
const featuredInflight = new Map<string, Promise<CategoryFeaturedProduct[]>>();
function fetchFeatured(slug: string): Promise<CategoryFeaturedProduct[]> {
  const hit = featuredCache.get(slug);
  if (hit) return Promise.resolve(hit);
  const inflight = featuredInflight.get(slug);
  if (inflight) return inflight;
  const p = api
    .get<CategoryNodeDetail>(`/api/category-tree/${encodeURIComponent(slug)}`)
    .then((res) => {
      const list = res?.data?.page?.featured ?? [];
      featuredCache.set(slug, list);
      return list;
    })
    .catch(() => [] as CategoryFeaturedProduct[])
    .finally(() => {
      featuredInflight.delete(slug);
    });
  featuredInflight.set(slug, p);
  return p;
}

function fetchTree(): Promise<CategoryL0[]> {
  if (treeCache) return Promise.resolve(treeCache);
  if (!treePromise) {
    treePromise = api
      .get<CategoryTreeResponse>("/api/category-tree")
      .then((res) => {
        treeCache = res?.data?.data ?? [];
        return treeCache;
      })
      .catch(() => {
        treePromise = null;
        return [];
      });
  }
  return treePromise;
}

const OPEN_DELAY = 120;
const CLOSE_DELAY = 160;
// Must match .mega-out duration in globals.css.
const EXIT_MS = 180;

function isLiveL1(l1: CategoryL1): boolean {
  return l1.children.length > 0 || (l1.productCount ?? 0) > 0;
}

function CategoryMegaMenu({
  label,
  icon,
  active,
  linkClassName,
}: {
  label: string;
  icon: string;
  active: boolean;
  linkClassName: string;
}) {
  const t = useTranslations("categories");
  const locale = useLocale();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // `closing` plays the exit animation before unmount (no instant vanish).
  const [closing, setClosing] = useState(false);
  const [tree, setTree] = useState<CategoryL0[] | null>(treeCache);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  // Editor-curated featured per selected L0 (undefined = not loaded yet).
  const [featuredBySlug, setFeaturedBySlug] = useState<
    Record<string, CategoryFeaturedProduct[] | undefined>
  >({});
  const [featuredLoading, setFeaturedLoading] = useState(false);
  const [topPx, setTopPx] = useState(76);
  const triggerRef = useRef<HTMLDivElement>(null);
  const openTimer = useRef<number | null>(null);
  const closeTimer = useRef<number | null>(null);
  const exitTimer = useRef<number | null>(null);

  // Animated hide: play .mega-out, then unmount. Re-entering mid-exit
  // cancels everything and keeps the menu open.
  const closeMenu = useCallback(() => {
    if (!open) return;
    if (closing) return;
    setClosing(true);
    if (exitTimer.current) window.clearTimeout(exitTimer.current);
    exitTimer.current = window.setTimeout(() => {
      exitTimer.current = null;
      setOpen(false);
      setClosing(false);
    }, EXIT_MS);
  }, [open, closing]);

  // ── Mouse-drag scrolling for the L0 column (touch keeps native scroll) ──
  const colRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    y: number;
    top: number;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef(false);
  const [dragging, setDragging] = useState(false);
  const onColPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = colRef.current;
    if (!el) return;
    drag.current = { y: e.clientY, top: el.scrollTop, moved: false };
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
  };
  const onColPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = colRef.current;
    if (!d || !el || e.pointerType !== "mouse") return;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dy) > 6) {
      d.moved = true;
      setDragging(true);
    }
    if (d.moved) el.scrollTop = d.top - dy;
  };
  const endColDrag = () => {
    const d = drag.current;
    drag.current = null;
    // A real drag must not trigger the row link underneath.
    if (d?.moved) {
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 0);
    }
    setDragging(false);
  };
  const onColClickCapture = (e: React.SyntheticEvent) => {
    if (suppressClick.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const clearTimers = () => {
    if (openTimer.current) window.clearTimeout(openTimer.current);
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    if (exitTimer.current) window.clearTimeout(exitTimer.current);
    openTimer.current = closeTimer.current = exitTimer.current = null;
  };

  // Prefetch immediately on first hover — no delay for the network.
  const prefetch = useCallback(() => {
    if (!treeCache && !treePromise) {
      fetchTree().then((rows) => setTree(rows));
    } else if (treeCache) {
      setTree(treeCache);
    }
  }, []);

  const scheduleOpen = useCallback(() => {
    prefetch();
    if (closeTimer.current) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    if (open) return;
    if (openTimer.current) return;
    openTimer.current = window.setTimeout(() => {
      openTimer.current = null;
      const rect = triggerRef.current?.getBoundingClientRect();
      if (rect) setTopPx(Math.round(rect.bottom + 10));
      setOpen(true);
    }, OPEN_DELAY);
  }, [open, prefetch]);

  // Instant close (navigation clicks, route change): no exit animation —
  // the page is already going away.
  const hardClose = useCallback(() => {
    clearTimers();
    setOpen(false);
    setClosing(false);
  }, []);

  const scheduleClose = useCallback(() => {
    if (openTimer.current) {
      window.clearTimeout(openTimer.current);
      openTimer.current = null;
    }
    if (closeTimer.current) return;
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null;
      closeMenu();
    }, CLOSE_DELAY);
  }, [closeMenu]);

  // Click toggles the menu in place — never navigates anywhere.
  const toggleOpen = useCallback(() => {
    clearTimers();
    if (open) {
      closeMenu();
      return;
    }
    prefetch();
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) setTopPx(Math.round(rect.bottom + 10));
    setClosing(false);
    setOpen(true);
  }, [open, prefetch, closeMenu]);

  const cancelClose = useCallback(() => {
    if (closeTimer.current) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    // Re-entered mid-exit: stay open, drop the exit animation.
    if (exitTimer.current) {
      window.clearTimeout(exitTimer.current);
      exitTimer.current = null;
    }
    setClosing(false);
  }, []);

  // Auto-open when redirected from the retired /categories route (?menu=categories).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("menu") !== "categories") return;
    params.delete("menu");
    const clean =
      window.location.pathname +
      (params.toString() ? `?${params.toString()}` : "") +
      window.location.hash;
    window.history.replaceState(null, "", clean);
    fetchTree().then((rows) => setTree(rows));
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) setTopPx(Math.round(rect.bottom + 10));
    setOpen(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Close on REAL route changes only (StrictMode-safe: compares values,
  // so mount double-effects never close the ?menu=categories auto-open).
  const prevPath = useRef(pathname);
  useEffect(() => {
    if (prevPath.current === pathname) return;
    prevPath.current = pathname;
    hardClose();
  }, [pathname, hardClose]);
  useEffect(() => {
    if (!open) return;
    const onScroll = () => closeMenu();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMenu();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, closeMenu]);
  useEffect(() => clearTimers, []);

  const selected: CategoryL0 | null =
    (selectedSlug ? tree?.find((l0) => l0.slug === selectedSlug) : null) ??
    tree?.[0] ??
    null;
  const liveL1 = (selected?.children ?? []).filter(isLiveL1).slice(0, 6);
  const preview = (selected?.preview ?? []).slice(0, 4);

  // Lazy-load the editor-curated Strapi featured for the selected L0
  // (same data as the /categories page). Cached per slug session-wide.
  useEffect(() => {
    const slug = selected?.slug;
    if (!slug) return;
    const cached = featuredCache.get(slug);
    if (cached) {
      setFeaturedBySlug((prev) =>
        prev[slug] ? prev : { ...prev, [slug]: cached },
      );
      setFeaturedLoading(false);
      return;
    }
    if (featuredInflight.has(slug)) return;
    setFeaturedLoading(true);
    let cancelled = false;
    fetchFeatured(slug).then((list) => {
      if (cancelled) return;
      setFeaturedBySlug((prev) => ({ ...prev, [slug]: list }));
      setFeaturedLoading(false);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.slug]);

  // Unified strip: editor-curated featured wins; newest-preview fallback
  // (still backend-driven) when the editor picked nothing / load failed.
  const featured = selected ? featuredBySlug[selected.slug] : undefined;
  const featuredCards =
    featured && featured.length > 0
      ? featured.slice(0, 4).map((p) => ({
          key: p.id,
          name: p.name,
          href:
            productHref(
              { id: p.id, name: p.name, seoTitle: p.seoTitle },
            ) || `/product/${p.slug}`,
          price: p.pricing?.priceRange?.start?.gross?.amount ?? 0,
          currency: p.pricing?.priceRange?.start?.gross?.currency ?? null,
          image: p.thumbnail?.url ?? null,
        }))
      : null;
  const cards =
    featuredCards ??
    preview.map((p) => ({
      key: p.id,
      name: p.name,
      href:
        productHref({ id: p.id, name: p.name }) ||
        `/product/${p.slug}`,
      price: p.price,
      currency: p.currency,
      image: p.image,
    }));
  const cardsLoading = featured === undefined && featuredLoading;

  return (
    <div
      ref={triggerRef}
      className="relative"
      onMouseEnter={scheduleOpen}
      onMouseLeave={scheduleClose}
    >
      <button
        type="button"
        onClick={toggleOpen}
        className={`${linkClassName} cursor-pointer`}
        aria-expanded={open ? "true" : undefined}
        aria-haspopup="true"
      >
        <Icon name={icon} size={17} />
        {label}
        <Icon
          name="ChevronDown"
          size={14}
          className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          className="fixed inset-x-0 z-40 hidden lg:block"
          style={{ top: topPx }}
        >
          {/* Handlers live on the CARD (not the full-width strip): leaving
              the card in ANY direction — sides included — closes the menu. */}
          <div
            className="max-w-6xl mx-auto px-6"
            onMouseEnter={cancelClose}
            onMouseLeave={scheduleClose}
          >
            <div className={`${closing ? "mega-out" : "mega-in"} rounded-3xl bg-white dark:bg-[#14161f] ring-1 ring-gray-200/70 dark:ring-white/10 shadow-2xl overflow-hidden`}>
              {!tree ? (
                <MegaSkeleton />
              ) : tree.length === 0 ? null : (
                <div className="grid grid-cols-[230px_1fr]">
                  {/* ── L0 column: drag-scrollable, rows link to their pages ── */}
                  <div
                    ref={colRef}
                    onPointerDown={onColPointerDown}
                    onPointerMove={onColPointerMove}
                    onPointerUp={endColDrag}
                    onPointerCancel={endColDrag}
                    onClickCapture={onColClickCapture}
                    className={`flex flex-col gap-1 p-2.5 max-h-[62vh] overflow-y-auto no-scrollbar border-e border-gray-100 dark:border-white/5 ${
                      dragging
                        ? "cursor-grabbing select-none"
                        : "cursor-grab"
                    }`}
                  >
                    {tree.map((l0) => {
                      const isActive = l0.slug === selected?.slug;
                      const iconUrl = pickMedia(l0.icon, 108);
                      return (
                        <Link
                          key={l0.id}
                          href={commerceHref(
                            {
                              slug: l0.slug,
                              title: l0.title,
                              link: l0.link,
                              saleor: l0.saleor,
                            },
                          )}
                          onClick={hardClose}
                          onMouseEnter={() => {
                            // Don't flip content mid-drag.
                            if (!drag.current?.moved) setSelectedSlug(l0.slug);
                          }}
                          onFocus={() => setSelectedSlug(l0.slug)}
                          draggable={false}
                          className={`flex items-center gap-2.5 rounded-2xl px-2.5 py-2 text-start transition-colors duration-150 ${
                            isActive
                              ? "bg-violet-50 dark:bg-violet-500/10 ring-1 ring-violet-300/60 dark:ring-violet-500/30"
                              : "hover:bg-gray-100/70 dark:hover:bg-white/5"
                          }`}
                        >
                          {iconUrl ? (
                            <span className="relative h-9 w-9 shrink-0 rounded-xl overflow-hidden bg-gray-50 dark:bg-[#1e202d] ring-1 ring-gray-200/70 dark:ring-white/10">
                              <Image
                                src={iconUrl}
                                alt=""
                                fill
                                className="object-cover"
                                sizes="36px"
                                unoptimized
                              />
                            </span>
                          ) : (
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gray-50 dark:bg-[#1e202d] text-sm font-extrabold text-gray-400">
                              {l0.title.slice(0, 1)}
                            </span>
                          )}
                          <span
                            className={`min-w-0 flex-1 truncate text-[13px] font-bold ${
                              isActive
                                ? "text-violet-700 dark:text-violet-300"
                                : "text-gray-700 dark:text-gray-300"
                            }`}
                          >
                            {l0.title}
                          </span>
                          <Icon
                            name="ChevronLeft"
                            size={14}
                            className={`shrink-0 transition-opacity ${
                              isActive
                                ? "text-violet-500 opacity-100"
                                : "opacity-0"
                            }`}
                          />
                        </Link>
                      );
                    })}
                  </div>

                  {/* ── Content: products first, then L1 groups ── */}
                  {selected && (
                    <div
                      key={selected.slug}
                      className="mega-fade flex min-h-[380px] flex-col gap-4 p-5"
                    >
                      {(cards.length > 0 || cardsLoading) && (
                        <div className="flex gap-3 overflow-x-auto no-scrollbar border-b border-gray-100 dark:border-white/5 pb-3.5">
                          {cardsLoading &&
                            cards.length === 0 &&
                            Array.from({ length: 4 }).map((_, i) => (
                              <div
                                key={i}
                                className="w-40 shrink-0 p-1.5"
                                aria-hidden="true"
                              >
                                <div className="h-16 w-full animate-pulse rounded-xl bg-gray-100 dark:bg-white/5" />
                                <div className="mt-1.5 h-3 w-5/6 animate-pulse rounded-full bg-gray-100 dark:bg-white/5" />
                                <div className="mt-1 h-3 w-2/5 animate-pulse rounded-full bg-gray-100 dark:bg-white/5" />
                              </div>
                            ))}
                          {cards.map((p) => {
                            const href = p.href;
                            const card = (
                              <>
                                {p.image ? (
                                  <span className="relative block h-16 w-full overflow-hidden rounded-xl bg-gray-50 dark:bg-[#1e202d]">
                                    <Image
                                      src={p.image}
                                      alt={p.name}
                                      fill
                                      className="object-cover"
                                      sizes="160px"
                                      unoptimized
                                    />
                                  </span>
                                ) : (
                                  <span className="grid h-16 w-full place-items-center rounded-xl bg-gray-100 dark:bg-white/5 text-gray-300 dark:text-gray-600">
                                    <Icon name="Package" size={24} />
                                  </span>
                                )}
                                <span className="mt-1.5 line-clamp-2 block min-h-8 text-[11px] font-semibold leading-tight text-gray-700 dark:text-gray-300">
                                  {p.name}
                                </span>
                                <span className="mt-0.5 block text-[11px] font-extrabold text-violet-600 dark:text-violet-300">
                                  {formatMoney(
                                    p.price,
                                    p.currency,
                                    locale,
                                  )}
                                </span>
                              </>
                            );
                            return href ? (
                              <Link
                                key={p.key}
                                href={href}
                                onClick={hardClose}
                                className="w-40 shrink-0 rounded-2xl p-1.5 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                              >
                                {card}
                              </Link>
                            ) : (
                              <div
                                key={p.key}
                                className="w-40 shrink-0 rounded-2xl p-1.5"
                              >
                                {card}
                              </div>
                            );
                          })}
                          <Link
                            href={commerceHref(
                              {
                                slug: selected.slug,
                                title: selected.title,
                                link: selected.link,
                                saleor: selected.saleor,
                              },
                            )}
                            onClick={hardClose}
                            className="flex w-28 shrink-0 flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-violet-300 dark:border-violet-500/40 text-violet-600 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-500/10 transition-colors"
                          >
                            <Icon name="ArrowLeft" size={22} />
                            <span className="px-2 text-center text-[11px] font-bold leading-tight">
                              {t("viewAll")}
                            </span>
                          </Link>
                        </div>
                      )}

                      <div className="grid flex-1 grid-cols-3 gap-5">
                        {liveL1.slice(0, 3).map((l1) => (
                          <div key={l1.id} className="min-w-0">
                            <Link
                              href={commerceHref(
                                {
                                  slug: l1.slug,
                                  title: l1.title,
                                  link: l1.link,
                                  saleor: l1.saleor,
                                },
                              )}
                              onClick={hardClose}
                              className="mb-2 flex items-center gap-1.5 font-bold text-sm text-gray-900 dark:text-white hover:text-violet-600 dark:hover:text-violet-300 transition-colors"
                            >
                              <span className="truncate">{l1.title}</span>
                              {(l1.productCount ?? 0) > 0 && (
                                <span className="shrink-0 rounded-full bg-gray-100 dark:bg-white/5 px-1.5 py-px text-[10px] font-semibold text-gray-400 dark:text-gray-500">
                                  {(l1.productCount ?? 0).toLocaleString(locale)}
                                </span>
                              )}
                            </Link>
                            <ul className="flex flex-col gap-1">
                              {l1.children.slice(0, 5).map((l2) => (
                                <li key={l2.id}>
                                  <Link
                                    href={commerceHref(
                                      {
                                        slug: l2.slug,
                                        title: l2.title,
                                        link: l2.link,
                                        saleor: l2.saleor,
                                      },
                                    )}
                                    onClick={hardClose}
                                    className="block truncate text-[13px] text-gray-500 dark:text-gray-400 hover:text-violet-600 dark:hover:text-violet-300 hover:ps-1 transition-all"
                                  >
                                    {l2.title}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Fixed-height skeleton — panel never jumps when data lands. */
function MegaSkeleton() {
  return (
    <div className="grid min-h-[380px] grid-cols-[230px_1fr]" aria-hidden="true">
      <div className="flex flex-col gap-2 border-e border-gray-100 dark:border-white/5 p-2.5">
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="flex items-center gap-2.5 px-2.5 py-2">
            <div className="h-9 w-9 shrink-0 animate-pulse rounded-xl bg-gray-100 dark:bg-white/5" />
            <div
              className="h-3 animate-pulse rounded-full bg-gray-100 dark:bg-white/5"
              style={{ width: `${52 + ((i * 37) % 40)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-4 p-5">
        <div className="grid flex-1 grid-cols-3 gap-5">
          {Array.from({ length: 3 }).map((_, c) => (
            <div key={c} className="flex flex-col gap-2">
              <div className="h-4 w-2/3 animate-pulse rounded-full bg-gray-100 dark:bg-white/5" />
              {Array.from({ length: 5 }).map((_, r) => (
                <div
                  key={r}
                  className="h-3 animate-pulse rounded-full bg-gray-100 dark:bg-white/5"
                  style={{ width: `${60 + ((r * 23 + c * 11) % 30)}%` }}
                />
              ))}
            </div>
          ))}
        </div>
        <div className="flex gap-3 border-t border-gray-100 dark:border-white/5 pt-3.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="w-40 shrink-0 p-1.5">
              <div className="h-16 w-full animate-pulse rounded-xl bg-gray-100 dark:bg-white/5" />
              <div className="mt-1.5 h-3 w-5/6 animate-pulse rounded-full bg-gray-100 dark:bg-white/5" />
              <div className="mt-1 h-3 w-2/5 animate-pulse rounded-full bg-gray-100 dark:bg-white/5" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default memo(CategoryMegaMenu);
