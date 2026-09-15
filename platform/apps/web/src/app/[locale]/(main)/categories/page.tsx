import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import CategoriesHeroIsland from "./components/CategoriesHeroIsland";
import CategoriesExplorer from "./components/CategoriesExplorer";
import { getCategoryTree } from "@/shared/utils/category-tree";

// ISR: cache categories for 5 minutes (backend caches 10 min in Redis)
export const revalidate = 300;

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

export default async function CategoriesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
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
      <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 pt-20 pb-10 flex flex-col gap-5 sm:gap-7">
        <CategoriesHeroIsland
          title={overview?.heroTitle || t("browseCategories")}
          subtitle={overview?.heroSubtitle || t("exploreDesc")}
          imageUrl={overview?.heroImage?.url ?? null}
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