// (main)/categories/components/HubProductGrid.tsx
//
// Responsive product grid for category focus view:
// 2 cols mobile, 4 cols desktop. Tiles: image, name, Toman price.
// Pure presentational — data arrives backend-enriched (layout philosophy).

import Link from "next/link";
import Image from "next/image";
import { formatMoney } from "@/lib/format-money";
import { productHref } from "@/shared/utils/product-url";
import type { NodeProduct } from "@/shared/types/category";

function imageUrl(image?: string | null): string | undefined {
  if (!image?.trim()) return undefined;
  if (image.startsWith("http")) return image;
  return image.startsWith("/media") ? image : `/media/${image}`;
}

export default function HubProductGrid({
  products,
  locale,
}: {
  products: NodeProduct[];
  locale: string;
}) {
  if (products.length === 0) return null;
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {products.map((p) => {
        const src = imageUrl(p.image);
        const href =
          productHref(p as any, locale) || `/${locale}/product/${p.slug}`;
        return (
          <Link
            key={p.id}
            href={href}
            className="group rounded-2xl bg-white dark:bg-[#14161f] border border-gray-100 dark:border-white/5 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 overflow-hidden"
          >
            <div className="relative w-full aspect-square bg-gray-50 dark:bg-white/5">
              {src ? (
                <Image
                  src={src}
                  alt={p.name}
                  fill
                  className="object-contain p-2 transition-transform duration-300 group-hover:scale-105"
                  sizes="(max-width: 1024px) 50vw, 25vw"
                  unoptimized
                />
              ) : (
                <div className="absolute inset-0 grid place-items-center text-3xl font-extrabold text-gray-200 dark:text-white/10">
                  {p.name.slice(0, 1)}
                </div>
              )}
            </div>
            <div className="p-2.5 sm:p-3">
              <p className="text-xs sm:text-sm font-semibold text-gray-800 dark:text-gray-100 truncate">
                {p.name}
              </p>
              <p className="mt-1 text-xs sm:text-sm font-extrabold text-[#7c3aed] dark:text-purple-300">
                {formatMoney(p.price, p.currency, locale)}
              </p>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
