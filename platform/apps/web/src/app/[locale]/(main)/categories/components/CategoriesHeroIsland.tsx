// (main)/categories/components/CategoriesHeroIsland.tsx
//
// Cohesive editorial header band for the categories overview.
// Zero purple badges, zero floating island cards — uses Sara Studio linen/sage tokens
// and custom embroidery icons.

import Image from "next/image";
import { strapiMediaUrl } from "@/shared/utils/category-tree";
import {
  EmbroideryHoopIcon,
  LinenSwatchIcon,
  StitchBlossomIcon,
  ThreadSpoolIcon,
} from "@/shared/ui/EmbroideryIcons";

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

  if (resolved) {
    return (
      <section className="relative overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <Image
          src={resolved}
          alt={imageAlt || ""}
          fill
          className="object-cover"
          sizes="(max-width: 1280px) 100vw, 1280px"
          priority
        />
        <div className="absolute inset-0 bg-[#172118]/65" />
        <div className="relative px-4 py-6 sm:px-6 sm:py-8 flex flex-col gap-3">
          <h1 className="font-heading text-xl sm:text-2xl font-bold text-[#FAF7F2] leading-snug">
            {title}
          </h1>
          <p className="text-[13px] sm:text-sm text-[#F5F2DF]/85 leading-relaxed max-w-2xl">
            {subtitle}
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1 text-xs font-medium text-[#F5F2DF]">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <EmbroideryHoopIcon size={14} className="text-[#D4E2C4]" />
              {l0} {categoriesLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <ThreadSpoolIcon size={14} className="text-[#D4E2C4]" />
              {l1} {groupsLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <LinenSwatchIcon size={14} className="text-[#D4E2C4]" />
              {l2} {subgroupsLabel}
            </span>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-5 sm:px-6 sm:py-6 flex items-start sm:items-center gap-4">
      <span className="hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#5B7344]/25 bg-[var(--bg-accent-soft)] text-[#5B7344] dark:border-[#8CA86E]/30 dark:text-[#8CA86E]">
        <StitchBlossomIcon size={22} />
      </span>

      <div className="flex-1 min-w-0">
        <h1 className="font-heading text-lg sm:text-2xl font-bold text-[var(--text-primary)] leading-snug">
          {title}
        </h1>
        <p className="mt-1 text-[13px] sm:text-sm text-[var(--text-muted)] leading-relaxed max-w-2xl">
          {subtitle}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] sm:text-xs font-medium">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#5B7344] dark:bg-[#8CA86E] px-2.5 py-1 text-[#FAF7F2] dark:text-[#172118] tabular-nums">
            <EmbroideryHoopIcon size={13} />
            {l0} {categoriesLabel}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[var(--text-secondary)] tabular-nums">
            <ThreadSpoolIcon size={13} className="text-[#5B7344] dark:text-[#8CA86E]" />
            {l1} {groupsLabel}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[var(--text-secondary)] tabular-nums">
            <LinenSwatchIcon size={13} className="text-[#5B7344] dark:text-[#8CA86E]" />
            {l2} {subgroupsLabel}
          </span>
        </div>
      </div>
    </section>
  );
}
