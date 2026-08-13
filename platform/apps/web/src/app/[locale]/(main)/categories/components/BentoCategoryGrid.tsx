import Link from "next/link";
import Image from "next/image";
import Icon from "@/shared/ui/AppIcon";
import MobileCategoryIconGrid from "./MobileCategoryIconGrid";
import { STRAPI_API_URL } from "@/config/domains";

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

const normalizeUrl = (url: string) => {
  if (url.startsWith("http")) return url;
  const base = process.env.NEXT_PUBLIC_CMS_URL || STRAPI_API_URL;
  return url.startsWith("/") ? `${base}${url}` : `${base}/${url}`;
};

export default function BentoCategoryGrid({ items }: { items: BentoItem[] }) {
  if (!items.length) return null;

  const first = items[0];
  const rest = items.slice(1);

  return (
    <section className="max-w-6xl mx-auto px-4 py-6 sm:py-8 lg:py-10">
      {/* Mobile (below md): icon grid. Desktop (md+): bento grid. */}
      <MobileCategoryIconGrid items={items} />

      <div className="hidden md:grid grid-cols-2 auto-rows-[150px] sm:auto-rows-[180px] lg:auto-rows-[210px] gap-3 sm:gap-4">
        <BentoCard
          item={first}
          className="row-span-2 col-span-1"
          size="large"
        />

        {rest.map((item, i) => {
          let className = "";
          if (i < 2) {
            className = "row-span-1 col-span-1";
          } else if (i === 2) {
            className = "row-span-1 col-span-2";
          } else if (i === 3) {
            className = "row-span-2 col-span-1";
          } else {
            className = "row-span-1 col-span-1";
          }

          return (
            <BentoCard
              key={item.id}
              item={item}
              className={className}
              size={i === 2 || i === 3 ? "wide" : "normal"}
            />
          );
        })}
      </div>
    </section>
  );
}

function BentoCard({
  item,
  className = "",
  size = "normal",
}: {
  item: BentoItem;
  className?: string;
  size?: "large" | "normal" | "wide";
}) {
  const imageUrl = item.image?.url ? normalizeUrl(item.image.url) : null;
  const alt = item.image?.alternativeText || item.title;
  const href = item.link || "#";

  const titleSize =
    size === "large"
      ? "text-lg sm:text-xl lg:text-2xl"
      : size === "wide"
      ? "text-sm sm:text-base lg:text-lg"
      : "text-sm sm:text-base";

  const subtitleSize =
    size === "large"
      ? "text-xs sm:text-sm"
      : "text-[11px] sm:text-xs";

  return (
    <Link
      href={href}
      className={`group relative block overflow-hidden rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-0.5 ${className}`}
    >
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt={alt}
          fill
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          sizes={
            size === "large"
              ? "(max-width: 640px) 50vw, 33vw"
              : size === "wide"
              ? "(max-width: 640px) 100vw, 66vw"
              : "(max-width: 640px) 50vw, 33vw"
          }
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-purple-100 via-indigo-50 to-blue-100 dark:from-purple-900/40 dark:via-indigo-900/30 dark:to-blue-900/40" />
      )}

      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

      {item.icon && (
        <div className="absolute top-3 right-3 sm:top-4 sm:right-4 w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center border border-white/15">
          <Icon
            name={item.icon as any}
            size={size === "large" ? 18 : 14}
            className="text-white"
          />
        </div>
      )}

      <div className="absolute inset-0 flex flex-col justify-end p-3 sm:p-4 lg:p-5">
        <h3
          className={`font-bold text-white leading-snug line-clamp-2 drop-shadow-sm ${titleSize}`}
        >
          {item.title}
        </h3>
        {item.subtitle && (
          <p
            className={`text-white/65 mt-1 line-clamp-1 ${subtitleSize}`}
          >
            {item.subtitle}
          </p>
        )}
      </div>
    </Link>
  );
}
