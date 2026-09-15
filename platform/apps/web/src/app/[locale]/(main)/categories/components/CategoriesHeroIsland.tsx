// (main)/categories/components/CategoriesHeroIsland.tsx
//
// Flat enterprise hero for the categories overview — NO gradients.
// Solid surface + purple accents. Optional CMS image renders as a
// contained thumbnail (never a full-bleed gradient banner).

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
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7c3aed] text-white text-[11px] sm:text-xs font-bold px-3 py-1 shadow-md shadow-purple-500/25">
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

      {resolved && (
        <span className="relative w-20 h-20 sm:w-28 sm:h-28 flex-shrink-0 rounded-2xl overflow-hidden bg-gray-100 dark:bg-white/5 border border-gray-100 dark:border-white/10">
          <Image
            src={resolved}
            alt={imageAlt || ""}
            fill
            className="object-cover"
            sizes="112px"
            unoptimized
          />
        </span>
      )}
    </section>
  );
}
