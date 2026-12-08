import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import CategoriesHeroIsland from "./components/CategoriesHeroIsland";
import CategoriesExplorer from "./components/CategoriesExplorer";
import { getCategoryTree, pickMedia } from "@/shared/utils/category-tree";

// UA-dependent (mobile island page vs desktop redirect) — never cache a
// single variant at the edge. Backend still caches the tree 10 min in Redis.
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "categories" });
  return {
    title: t("browseCategories"),
    description: t("exploreDesc"),
  };
}

/** Phones/tablets keep the island page; desktop owns the hover mega menu. */
function isMobileDevice(ua: string | null): boolean {
  if (!ua) return false;
  return /android|iphone|ipad|ipod|mobile|tablet|phone/i.test(ua);
}

export default async function CategoriesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  // Desktop (and any manual URL visit from desktop): land on the homepage
  // with ?menu=categories, which auto-opens the mega menu.
  const ua = (await headers()).get("user-agent");
  if (!isMobileDevice(ua)) {
    redirect(`/${locale}/?menu=categories`);
  }

  const t = await getTranslations({ locale, namespace: "categories" });
  const { data: tree, overview } = await getCategoryTree();

  if (!tree.length) {
    notFound();
  }

  const l1Count = tree.reduce((sum, l0) => sum + l0.children.length, 0);
  const l2Count = tree.reduce(
    (sum, l0) =>
      sum + l0.children.reduce((s, l1) => s + (l1.children?.length || 0), 0),
    0,
  );

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0b0c10]">
      <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 pt-16 pb-10 flex flex-col gap-5 sm:gap-7">
        <CategoriesHeroIsland
          title={overview?.heroTitle || t("browseCategories")}
          subtitle={overview?.heroSubtitle || t("exploreDesc")}
          imageUrl={pickMedia(overview?.heroImage, 1000)}
          imageAlt={overview?.heroImage?.alternativeText ?? undefined}
          l0={tree.length}
          l1={l1Count}
          l2={l2Count}
          categoriesLabel={t("statsCategories")}
          groupsLabel={t("statsGroups")}
          subgroupsLabel={t("statsSubgroups")}
        />
        <CategoriesExplorer tree={tree} locale={locale} />
      </div>
    </div>
  );
}
