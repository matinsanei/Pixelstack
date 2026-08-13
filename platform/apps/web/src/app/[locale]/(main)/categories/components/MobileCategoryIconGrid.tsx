import Link from "next/link";
import Icon from "@/shared/ui/AppIcon";

interface MobileCategoryItem {
  id: string | number;
  title: string;
  subtitle?: string;
  link?: string;
  icon?: string;
  /** Marks the card as the currently selected/visited category (amber glow). */
  active?: boolean;
}

interface MobileCategoryIconGridProps {
  items: MobileCategoryItem[];
}

/**
 * Mobile-only Icon Grid for the categories page.
 * Rendered below `md`; the desktop bento grid takes over at `md` and up.
 *
 * Cards are 1:1 squares with a line icon on top, the category name in the
 * middle and the item subtitle/count faintly at the bottom. Data uses the
 * same Strapi fields as the bento grid (`icon`, `title`, `subtitle`, `link`)
 * — no schema changes required.
 */
export default function MobileCategoryIconGrid({
  items,
}: MobileCategoryIconGridProps) {
  if (!items.length) return null;

  return (
    <section aria-label="Product categories" className="md:hidden">
      <div role="list" className="grid grid-cols-3 gap-2.5 sm:gap-3">
        {items.map((item, index) => (
          <MobileCategoryCard key={item.id} item={item} index={index} />
        ))}
      </div>
    </section>
  );
}

function MobileCategoryCard({
  item,
  index,
}: {
  item: MobileCategoryItem;
  index: number;
}) {
  const href = item.link || "#";

  return (
    <div
      role="listitem"
      className="animate-fade-in-up motion-reduce:animate-none motion-reduce:opacity-100"
      style={{
        animationDelay: `${Math.min(index, 12) * 60}ms`,
        animationFillMode: "both",
      }}
    >
      <Link
        href={href}
        className={[
          "group relative flex aspect-square w-full flex-col items-center justify-center overflow-hidden rounded-2xl border p-2 text-center transition-all duration-300 ease-smooth",
          "hover:scale-[1.04] hover:shadow-md active:scale-[0.97]",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60",
          item.active
            ? "border-amber-500 bg-amber-500/[0.06] shadow-[0_0_18px_-2px_rgba(245,158,11,0.45)] dark:border-amber-400 dark:bg-amber-400/10"
            : "border-gray-200 bg-white shadow-sm hover:border-amber-400/70 dark:border-white/10 dark:bg-white/[0.04] dark:hover:border-amber-400/60",
        ].join(" ")}
      >
        <Icon
          name={item.icon || "Folder"}
          size={26}
          strokeWidth={1.5}
          className="text-amber-500 transition-colors duration-300 dark:text-amber-400"
        />

        <h3 className="mt-2 line-clamp-2 text-[12px] font-semibold leading-tight text-gray-800 dark:text-white">
          {item.title}
        </h3>

        {item.subtitle && (
          <p className="mt-0.5 line-clamp-1 text-[10px] font-medium text-gray-400 dark:text-neutral-500">
            {item.subtitle}
          </p>
        )}
      </Link>
    </div>
  );
}
