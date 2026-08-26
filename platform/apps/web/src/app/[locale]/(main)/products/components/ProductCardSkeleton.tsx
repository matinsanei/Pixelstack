// Enterprise skeleton for ProductCardGrid
// Uses CSS shimmer animation — no JS required, zero runtime cost.

const ProductCardSkeleton = () => (
  <div
    aria-hidden="true"
    className="flex flex-col h-full w-full bg-white dark:bg-[#16161a] rounded-2xl overflow-hidden border border-gray-100 dark:border-white/[0.04]"
  >
    {/* Image area */}
    <div className="relative w-full aspect-[4/5] min-h-[220px] max-h-[320px] bg-gray-100 dark:bg-[#1a1a1f] overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 dark:via-white/5 to-transparent -translate-x-full animate-shimmer" />
      {/* Badge placeholder */}
      <div className="absolute top-3 left-3 h-5 w-14 bg-gray-200/70 dark:bg-white/[0.07] rounded-md" />
      {/* Wishlist button placeholder */}
      <div className="absolute top-3 right-3 h-8 w-8 bg-gray-200/70 dark:bg-white/[0.07] rounded-full" />
    </div>

    {/* Content */}
    <div className="flex flex-col flex-grow p-4 sm:p-5">
      {/* Title lines */}
      <div className="space-y-2 mb-4">
        <div className="h-3.5 bg-gray-100 dark:bg-white/[0.06] rounded-lg w-full" />
        <div className="h-3.5 bg-gray-100 dark:bg-white/[0.06] rounded-lg w-3/4" />
      </div>

      {/* Price + rating */}
      <div className="mt-auto flex items-end justify-between gap-2 pt-2">
        <div className="flex flex-col gap-1.5">
          {/* Strikethrough placeholder */}
          <div className="h-3 bg-gray-100 dark:bg-white/[0.05] rounded w-16" />
          {/* Main price */}
          <div className="h-6 bg-gray-100 dark:bg-white/[0.07] rounded-lg w-24" />
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-3.5 w-3.5 bg-gray-100 dark:bg-white/[0.06] rounded-full" />
          <div className="h-3.5 w-8 bg-gray-100 dark:bg-white/[0.06] rounded" />
        </div>
      </div>
    </div>
  </div>
);

export default ProductCardSkeleton;
