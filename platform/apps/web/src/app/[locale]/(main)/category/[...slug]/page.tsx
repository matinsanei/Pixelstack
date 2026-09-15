// src/app/[locale]/(main)/category/[...slug]/page.tsx
//
// Strapi category HUB page (the "real" categories — NOT bento).
// Single segment  → /category/<strapiSlug>
// Multi segment   → last segment wins (e.g. /category/l0/l1 resolves l1)
//
// Island architecture: no divider lines — spacing via gap, floating cards
// with deep rounded corners. Accent: #7c3aed.
//
// Bypass logic: a node with no page content and exactly one child redirects
// to that child; a childless pageless node with a Saleor match redirects to
// the commerce listing; otherwise 404.

import Link from "next/link";
import Image from "next/image";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { formatMoney } from "@/lib/format-money";
import { productHref } from "@/shared/utils/product-url";
import { STRAPI_API_URL } from "@/config/domains";
import type {
  CategoryL0,
  CategoryNodeDetail,
} from "@/shared/types/category";
import {
  commerceHref,
  getCategoryNode,
  getCategoryTree,
  hubHref,
} from "@/shared/utils/category-tree";

export const revalidate = 300;

const normalizeStrapiUrl = (url?: string | null): string | null => {
  if (!url) return null;
  if (url.startsWith("http")) return url;
  const base = process.env.NEXT_PUBLIC_CMS_URL || STRAPI_API_URL || "";
  return url.startsWith("/") ? `${base}${url}` : `${base}/${url}`;
};

function hasPageContent(detail: CategoryNodeDetail): boolean {
  const p = detail.page;
  if (!p) return false;
  return Boolean(
    p.heroTitle || p.heroSubtitle || p.heroImage || p.featuredIds.length > 0,
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[]; locale: string }>;
}): Promise<Metadata> {
  const { slug, locale } = await params;
  void locale;
  const nodeSlug = decodeURIComponent(slug[slug.length - 1] || "");
  const detail = await getCategoryNode(nodeSlug);
  if (!detail) return { title: "Category Not Found" };
  return {
    title: detail.page?.heroTitle || detail.title,
    description: detail.page?.heroSubtitle || detail.title,
  };
}

export default async function CategoryHubPage({
  params,
}: {
  params: Promise<{ slug: string[]; locale: string }>;
}) {
  const { slug: segments, locale } = await params;
  const nodeSlug = decodeURIComponent(segments[segments.length - 1] || "");

  const [detail, tree] = await Promise.all([
    getCategoryNode(nodeSlug),
    getCategoryTree(),
  ]);
  if (!detail) notFound();

  // ── Bypass: empty node with a single child → go to the child ──
  if (!hasPageContent(detail) && detail.children.length === 1) {
    const only = detail.children[0];
    permanentRedirect(hubHref(only.slug, locale));
  }
  // ── Leaf commerce node with no page → go to the Saleor listing ──
  if (!hasPageContent(detail) && detail.children.length === 0 && detail.saleor) {
    permanentRedirect(commerceHref(detail as any, locale));
  }
  if (!hasPageContent(detail) && detail.children.length === 0) notFound();

  const activeL0 = findActiveL0(tree, detail);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0b0c10]">
      <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 py-4 sm:py-6 flex gap-4 lg:gap-6">
        {/* ── Desktop rail (sticky L0) ── */}
        {tree.length > 0 && (
          <aside className="hidden lg:block w-60 xl:w-64 flex-shrink-0">
            <nav className="sticky top-24 flex flex-col gap-1.5 rounded-3xl bg-white dark:bg-[#14161f] border border-gray-100 dark:border-white/5 p-2.5 shadow-sm">
              {tree.map((l0) => {
                const active = activeL0?.slug === l0.slug || l0.slug === detail.slug;
                return (
                  <Link
                    key={l0.id}
                    href={hubHref(l0.slug, locale)}
                    aria-current={active ? "true" : undefined}
                    className={`flex items-center gap-2.5 rounded-2xl px-2.5 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "bg-[#7c3aed] text-white shadow-md shadow-purple-500/25"
                        : "text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5"
                    }`}
                  >
                    {normalizeStrapiUrl(l0.icon?.url) ? (
                      <span className="relative w-8 h-8 flex-shrink-0 rounded-xl overflow-hidden bg-gray-100 dark:bg-white/10">
                        <Image
                          src={normalizeStrapiUrl(l0.icon!.url)!}
                          alt=""
                          fill
                          className="object-cover"
                          sizes="32px"
                          unoptimized
                        />
                      </span>
                    ) : (
                      <span
                        className={`w-8 h-8 flex-shrink-0 rounded-xl flex items-center justify-center text-xs font-bold ${
                          active ? "bg-white/20 text-white" : "bg-purple-100 dark:bg-purple-500/15 text-[#7c3aed] dark:text-purple-300"
                        }`}
                      >
                        {l0.title.slice(0, 1)}
                      </span>
                    )}
                    <span className="min-w-0 flex-1 truncate">{l0.title}</span>
                    {l0.children.length > 0 && (
                      <span
                        className={`text-[11px] font-bold tabular-nums px-1.5 py-0.5 rounded-full ${
                          active ? "bg-white/20 text-white" : "bg-gray-100 dark:bg-white/10 text-gray-500 dark:text-gray-300"
                        }`}
                      >
                        {l0.children.length}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </aside>
        )}

        {/* ── Main column ── */}
        <div className="flex-1 min-w-0 flex flex-col gap-4 sm:gap-5">
          {/* Mobile L0 chips */}
          {tree.length > 0 && (
            <div className="lg:hidden flex gap-2 overflow-x-auto no-scrollbar -mx-3 px-3 pb-1">
              {tree.map((l0) => {
                const active = activeL0?.slug === l0.slug || l0.slug === detail.slug;
                return (
                  <Link
                    key={l0.id}
                    href={hubHref(l0.slug, locale)}
                    className={`flex-shrink-0 rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors border ${
                      active
                        ? "bg-[#7c3aed] border-[#7c3aed] text-white shadow-md shadow-purple-500/25"
                        : "bg-white dark:bg-[#1e202d] border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-200"
                    }`}
                  >
                    {l0.title}
                  </Link>
                );
              })}
            </div>
          )}

          {/* Breadcrumb */}
          {detail.breadcrumb.length > 0 && (
            <nav aria-label="breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
              {detail.breadcrumb.map((crumb) => (
                <span key={crumb.slug} className="flex items-center gap-1.5">
                  <Link href={hubHref(crumb.slug, locale)} className="hover:text-[#7c3aed] transition-colors">
                    {crumb.title}
                  </Link>
                  <span aria-hidden="true">/</span>
                </span>
              ))}
              <span className="font-semibold text-gray-800 dark:text-gray-100">{detail.title}</span>
            </nav>
          )}

          {/* Hero island — only when the node has category_page data */}
          {detail.page && (detail.page.heroTitle || detail.page.heroImage) && (
            <section className="relative overflow-hidden rounded-3xl bg-white dark:bg-[#14161f] border border-gray-100 dark:border-white/5 shadow-sm">
              {normalizeStrapiUrl(detail.page.heroImage?.url) && (
                <div className="relative w-full aspect-[21/9] sm:aspect-[21/7]">
                  <Image
                    src={normalizeStrapiUrl(detail.page.heroImage!.url)!}
                    alt={detail.page.heroImage?.alternativeText || detail.title}
                    fill
                    className="object-cover"
                    sizes="(max-width: 1024px) 100vw, 800px"
                    priority
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
                </div>
              )}
              {(detail.page.heroTitle || detail.page.heroSubtitle) && (
                <div className="p-4 sm:p-6">
                  {detail.page.heroTitle && (
                    <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white leading-snug">
                      {detail.page.heroTitle}
                    </h1>
                  )}
                  {detail.page.heroSubtitle && (
                    <p className="mt-1.5 text-sm text-gray-500 dark:text-gray-300 leading-relaxed">
                      {detail.page.heroSubtitle}
                    </p>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Featured (Quick Picks) */}
          {detail.page && detail.page.featured.length > 0 && (
            <section className="rounded-3xl bg-white dark:bg-[#14161f] border border-gray-100 dark:border-white/5 shadow-sm p-4 sm:p-5">
              {(detail.page.featuredTitle || detail.page.featuredSubtitle) && (
                <div className="mb-3 px-1">
                  {detail.page.featuredTitle && (
                    <h2 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white">
                      {detail.page.featuredTitle}
                    </h2>
                  )}
                  {detail.page.featuredSubtitle && (
                    <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                      {detail.page.featuredSubtitle}
                    </p>
                  )}
                </div>
              )}
              <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 snap-x">
                {detail.page.featured.map((product) => (
                  <FeaturedCard key={product.id} product={product} locale={locale} />
                ))}
              </div>
            </section>
          )}

          {/* L1 islands with L2 chips */}
          {detail.children.length > 0 && (
            <div className="flex flex-col gap-4 sm:gap-5">
              {detail.children.map((l1) => (
                <section
                  key={l1.id}
                  className="rounded-3xl bg-white dark:bg-[#14161f] border border-gray-100 dark:border-white/5 shadow-sm p-4 sm:p-5"
                >
                  <div className="flex items-center gap-3">
                    {normalizeStrapiUrl(l1.icon?.url) ? (
                      <span className="relative w-11 h-11 flex-shrink-0 rounded-2xl overflow-hidden bg-gray-100 dark:bg-white/10">
                        <Image
                          src={normalizeStrapiUrl(l1.icon!.url)!}
                          alt=""
                          fill
                          className="object-cover"
                          sizes="44px"
                          unoptimized
                        />
                      </span>
                    ) : (
                      <span className="w-11 h-11 flex-shrink-0 rounded-2xl bg-purple-100 dark:bg-purple-500/15 text-[#7c3aed] dark:text-purple-300 flex items-center justify-center text-base font-extrabold">
                        {l1.title.slice(0, 1)}
                      </span>
                    )}
                    <div className="flex-1 min-w-0">
                      <h2 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-white truncate">
                        <Link href={commerceHref(l1 as any, locale)} className="hover:text-[#7c3aed] transition-colors">
                          {l1.title}
                        </Link>
                      </h2>
                      {l1.children.length > 0 && (
                        <p className="text-xs text-gray-400 dark:text-gray-500">
                          {l1.children.length} groups
                        </p>
                      )}
                    </div>
                  </div>
                  {l1.children.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {l1.children.map((l2) => (
                        <Link
                          key={l2.id}
                          href={commerceHref(l2 as any, locale)}
                          className="rounded-full bg-gray-100 dark:bg-[#1e202d] border border-gray-200/70 dark:border-white/10 px-3.5 py-1.5 text-[13px] font-medium text-gray-700 dark:text-gray-200 hover:border-[#7c3aed] hover:text-[#7c3aed] dark:hover:text-purple-300 transition-colors"
                        >
                          {l2.title}
                        </Link>
                      ))}
                    </div>
                  )}
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Find the L0 ancestor of the current node (for rail highlight). */
function findActiveL0(tree: CategoryL0[], detail: CategoryNodeDetail): CategoryL0 | null {
  if (tree.some((l0) => l0.slug === detail.slug)) {
    return tree.find((l0) => l0.slug === detail.slug) || null;
  }
  const inL0 = tree.find((l0) => l0.children.some((l1) => l1.slug === detail.slug));
  if (inL0) return inL0;
  const l0Slugs = new Set(detail.breadcrumb.map((c) => c.slug));
  return tree.find((l0) => l0Slugs.has(l0.slug)) || null;
}

function FeaturedCard({
  product,
  locale,
}: {
  product: NonNullable<CategoryNodeDetail["page"]>["featured"][number];
  locale: string;
}) {
  const amount = product.pricing?.priceRange?.start?.gross?.amount;
  const currency = product.pricing?.priceRange?.start?.gross?.currency;
  const priceLabel =
    typeof amount === "number" ? formatMoney(amount, currency, locale) : "";
  const thumb = product.thumbnail?.url || null;
  const href = productHref(product as any, locale) || `/${locale}/product/${product.slug}`;

  return (
    <Link
      href={href}
      className="group w-36 sm:w-44 flex-shrink-0 snap-start rounded-2xl bg-gray-50 dark:bg-[#1e202d] border border-gray-100 dark:border-white/5 overflow-hidden hover:border-[#7c3aed]/50 transition-colors"
    >
      <div className="relative w-full aspect-square bg-white dark:bg-white/5">
        {thumb ? (
          <Image
            src={thumb}
            alt={product.thumbnail?.alt || product.name}
            fill
            className="object-contain p-2 transition-transform duration-300 group-hover:scale-105"
            sizes="176px"
            unoptimized
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-2xl font-extrabold text-gray-200 dark:text-white/20">
            {product.name.slice(0, 1)}
          </div>
        )}
      </div>
      <div className="p-2.5">
        <p className="text-xs sm:text-[13px] font-semibold text-gray-800 dark:text-gray-100 truncate">
          {product.name}
        </p>
        {priceLabel && (
          <p className="mt-1 text-xs sm:text-[13px] font-extrabold text-[#7c3aed] dark:text-purple-300">
            {priceLabel}
          </p>
        )}
      </div>
    </Link>
  );
}
