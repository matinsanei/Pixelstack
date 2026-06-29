import { notFound } from "next/navigation";
import type { Metadata } from "next";
import BentoCategoryGrid from "./components/BentoCategoryGrid";
import CategoriesHero from "./components/CategoriesHero";

export const dynamic = "force-dynamic";
export const revalidate = 300;

const IS_SERVER = typeof window === "undefined";
const API_BASE_URL = IS_SERVER
  ? process.env.API_BASE_URL || "http://custom-api:3000"
  : process.env.NEXT_PUBLIC_API_URL || "http://api.pixelstack.cloud";

interface BentoItem {
  id: string | number;
  title: string;
  subtitle?: string;
  link?: string;
  icon?: string;
  image?: {
    url: string;
    alternativeText?: string | null;
  } | null;
}

async function getBentoPageData() {
  try {
    const res = await fetch(`${API_BASE_URL}/api/bento-categories`, {
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export default async function CategoriesPage() {
  const result = await getBentoPageData();

  if (!result?.data?.length) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#16161a]">
      <CategoriesHero
        backgroundImage={result.heroImage ?? undefined}
        title={result.heroTitle}
        subtitle={result.heroSubtitle}
        itemCount={result.data.length}
      />
      <BentoCategoryGrid items={result.data} />
    </div>
  );
}

export const metadata: Metadata = {
  title: "Categories",
  description: "Browse our product categories",
};
