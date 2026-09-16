// (main)/categories/components/CategoriesHeroIsland.tsx
//
// Flat enterprise hero for the categories overview — NO gradients.
// Without image: solid surface + purple accents.
// With CMS image: full-bleed cover + flat dark scrim.

import Icon from "@/shared/ui/AppIcon";
import Image from "next/image";
import { strapiMediaUrl } from "@/shared/utils/category-tree";

export default function CategoriesHeroIsland({
  title,
  subtitle,
  imageUrl,
  imageAlt,
  l0,
  l1,
  l2,
  categoriesLabel,
  groupsLabel,
  subgroupsLabel,
}: {
  title: string;
  subtitle: string;
  imageUrl?: string | null;
  imageAlt?: string | null;
  l0: number;
  l1: number;
  l2: number;
  categoriesLabel: string;
  groupsLabel: string;
  subgroupsLabel: string;
}) {
  const resolved = strapiMediaUrl(imageUrl);
  // With a CMS image: full-bleed cover background + flat scrim (no gradients).
  if (resolved) {
    return (
      <section className="relative overflow-hidden rounded-3xl border border-gray-100 dark:border-white/5 shadow-sm">
        <Image
          src={resolved}
          alt={imageAlt || ""}
          fill
          className="object-cover"
          sizes="(max-width: 1280px) 100vw, 1280px"
          priority
        />
        <div className="absolute inset-0 bg-black/60" />
        <div className="relative p-5 sm:p-6 flex flex-col gap-3">
          <h1 className="text-lg sm:text-2xl font-extrabold text-white leading-snug">
            {title}
          </h1>
          <p className="text-[13px] sm:text-sm text-white/85 leading-relaxed line-clamp-2">
            {subtitle}
          </p>
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white text-gray-900 text-[11px] sm:text-xs font-extrabold px-3 py-1 shadow-md">
              <Icon name="Shapes" size={13} />
              {l0} {categoriesLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 text-white border border-white/25 text-[11px] sm:text-xs font-bold px-3 py-1 backdrop-blur-sm">
              <Icon name="Folder" size={13} />
              {l1} {groupsLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 text-white border border-white/25 text-[11px] sm:text-xs font-bold px-3 py-1 backdrop-blur-sm">
              <Icon name="Tags" size={13} />
              {l2} {subgroupsLabel}
            </span>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className="rounded-3xl bg-white dark:bg-[#14161f] border border-gray-100 dark:border-white/5 shadow-sm p-5 sm:p-6 flex items-center gap-4 sm:gap-5">
      <span className="hidden sm:flex w-12 h-12 flex-shrink-0 rounded-2xl bg-[#7c3aed]/10 dark:bg-[#7c3aed]/20 text-[#7c3aed] dark:text-purple-300 items-center justify-center">
        <Icon name="LayoutGrid" size={22} />
      </span>

      <div className="flex-1 min-w-0">
        <h1 className="text-lg sm:text-2xl font-extrabold text-gray-900 dark:text-white leading-snug">
          {title}
        </h1>
        <p className="mt-1 text-[13px] sm:text-sm text-gray-500 dark:text-gray-400 leading-relaxed line-clamp-2">
          {subtitle}
        </p>
        <div className="flex flex-wrap gap-1.5 sm:gap-2 mt-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7c3aed] text-white text-[11px] sm:text-xs font-extrabold px-3 py-1 shadow-md shadow-purple-500/25">
            <Icon name="Shapes" size={13} />
            {l0} {categoriesLabel}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7c3aed]/10 dark:bg-[#7c3aed]/20 text-[#7c3aed] dark:text-purple-300 text-[11px] sm:text-xs font-bold px-3 py-1">
            <Icon name="Folder" size={13} />
            {l1} {groupsLabel}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7c3aed]/10 dark:bg-[#7c3aed]/20 text-[#7c3aed] dark:text-purple-300 text-[11px] sm:text-xs font-bold px-3 py-1">
            <Icon name="Tags" size={13} />
            {l2} {subgroupsLabel}
          </span>
        </div>
      </div>
    </section>
  );
}
