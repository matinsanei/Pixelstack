import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import CompareClient from "./CompareClient";

/**
 * Product comparison page — Ghaem Plastic
 */

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nav" });
  const brand = locale === "fa" ? "قائم پلاست" : "Ghaemplast";
  return {
    title: `${t("compare")} | ${brand}`,
    description: "Compare products side-by-side and choose the best option.",
  };
}

export default function ComparePage() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <Suspense fallback={<ComparePageSkeleton />}>
        <CompareClient />
      </Suspense>
    </div>
  );
}

/**
 * Skeleton loader displayed while the comparison page content is loading.
 * Improves perceived performance and user experience.
 */
function ComparePageSkeleton() {
  return (
    <div className="container mx-auto px-4 py-8">
      <div className="animate-pulse">
        <div className="h-8 bg-gray-200 rounded w-48 mb-8" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map((i) => (
            <div key={i} className="bg-white rounded-xl p-6 h-96">
              <div className="h-48 bg-gray-200 rounded mb-4" />
              <div className="h-4 bg-gray-200 rounded w-3/4 mb-2" />
              <div className="h-4 bg-gray-200 rounded w-1/2" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
