import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import BentoCategoryGrid from "./components/BentoCategoryGrid";
import CategoriesHero from "./components/CategoriesHero";
import {
  commerceHref,
  getCategoryTree,
  hubHref,
} from "@/shared/utils/category-tree";

// ISR: cache categories for 5 minutes (backend caches 10 min in Redis)
export const revalidate = 300;

export default async function CategoriesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "categories" });
  const tree = await getCategoryTree();

  if (!tree.length) {
    notFound();
  }

  // Map the real Strapi tree onto the existing island grid.
  // Saleor-matched nodes deep-link to the commerce listing, the rest
  // open the Strapi hub page for that category.
  const items = tree.map((node) => ({
    id: node.id,
    title: node.title,
    subtitle: undefined as string | undefined,
    link: node.saleor
      ? commerceHref({ slug: node.slug, title: node.title, saleor: node.saleor }, locale)
      : hubHref(node.slug, locale),
    image: node.icon
      ? { url: node.icon.url, alternativeText: node.icon.alternativeText }
      : null,
  }));

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#16161a]">
      <CategoriesHero
        title={t("browseCategories")}
        subtitle={t("exploreDesc")}
        itemCount={tree.length}
      />
      <BentoCategoryGrid items={items} />
    </div>
  );
}

export const metadata: Metadata = {
  title: "Categories",
  description: "Browse our product categories",
};
