import React, { useRef } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { FiArrowLeft, FiGrid } from 'react-icons/fi'
import clsx from 'clsx'
import { getStrapiMediaUrl } from '../../lib/strapi'

/* ===============================
Types
=============================== */

interface StrapiMedia {
  url: string
  width?: number
  height?: number
}

interface CategoryItem {
  id: string | number
  label: string
  icon: StrapiMedia | StrapiMedia[]
  link?: string
  productCount?: number
}

interface CategoryGridProps {
  title: string
  subtitle?: string
  IconItem?: CategoryItem[]
  isLoading?: boolean
  layout?: 'carousel' | 'grid'
  viewAllLink?: string
}

/* ===============================
Strapi Image Hook
=============================== */

const useStrapiMedia = (mediaObject: CategoryItem['icon'] | undefined) => {
  const fallback = '/fallback-category-image.svg'

  const image = Array.isArray(mediaObject) ? mediaObject[0] : mediaObject

  if (!image?.url) return fallback

  return getStrapiMediaUrl(image.url) || fallback
}

/* ===============================
Drag Scroll Hook
=============================== */

const useDragScroll = () => {
  const ref = useRef<HTMLDivElement>(null)

  const isDown = useRef(false)
  const startX = useRef(0)
  const scrollLeft = useRef(0)

  const onMouseDown = (e: React.MouseEvent) => {
    if (!ref.current) return
    isDown.current = true
    startX.current = e.pageX - ref.current.offsetLeft
    scrollLeft.current = ref.current.scrollLeft
  }

  const onMouseLeave = () => (isDown.current = false)
  const onMouseUp = () => (isDown.current = false)

  const onMouseMove = (e: React.MouseEvent) => {
    if (!isDown.current || !ref.current) return
    e.preventDefault()

    const x = e.pageX - ref.current.offsetLeft
    const walk = (x - startX.current) * 1.3

    ref.current.scrollLeft = scrollLeft.current - walk
  }

  return {
    ref,
    handlers: {
      onMouseDown,
      onMouseLeave,
      onMouseUp,
      onMouseMove,
    },
  }
}

/* ===============================
Skeleton
=============================== */

const SkeletonCard = ({ layout }: { layout: 'carousel' | 'grid' }) => (
  <div
    className={clsx(
      'flex-shrink-0 animate-pulse',
      layout === 'carousel'
        ? 'w-[150px] sm:w-[170px] md:w-[220px]'
        : 'w-full max-w-[180px] mx-auto'
    )}
  >
    <div className="aspect-[3/4] w-full rounded-2xl bg-gray-200 dark:bg-gray-700" />
  </div>
)

/* ===============================
Card
=============================== */

const IconCard = ({
  item,
  layout,
}: {
  item: CategoryItem
  layout: 'carousel' | 'grid'
}) => {
  const src = useStrapiMedia(item.icon)

  return (
    <div
      className={clsx(
        'group relative flex-shrink-0',
        layout === 'carousel'
          ? 'w-[150px] sm:w-[170px] md:w-[220px]'
          : 'w-full max-w-[180px] mx-auto'
      )}
    >
      <Link
        href={item.link || '#'}
        className="block aspect-[3/4] overflow-hidden rounded-2xl bg-gray-100 dark:bg-gray-800 shadow-md transition hover:shadow-xl"
      >
        <div className="relative w-full h-full">
          <Image
            src={src}
            alt={item.label}
            fill
            className="object-cover"
            sizes="(max-width:768px) 160px,(max-width:1200px) 200px,220px"
          />

          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />

          <div className="absolute bottom-0 w-full p-3 text-white">
            <h3 className="font-bold text-sm sm:text-base">
              {item.label}
            </h3>

            <div className="flex justify-between items-center text-xs mt-1">
              {item.productCount && (
                <span className="bg-black/40 px-2 py-0.5 rounded-full">
                  {item.productCount}
                </span>
              )}

              <span className="flex items-center gap-1 text-blue-300">
                View <FiArrowLeft />
              </span>
            </div>
          </div>
        </div>
      </Link>
    </div>
  )
}

/* ===============================
Main Component
=============================== */

const CategoryGridComponent: React.FC<CategoryGridProps> = ({
  title,
  subtitle = 'Explore our popular categories and find the best products.',
  IconItem: icons = [],
  isLoading = false,
  layout = 'carousel',
  viewAllLink = '/categories',
}) => {
  const { ref, handlers } = useDragScroll()

  const hasContent = icons.length > 0

  return (
    <section className="w-full">

      <div className="mx-auto max-w-[1600px] w-full px-4 lg:px-6">

        {/* header */}

        <div className="text-center">
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight">
            {title}
          </h2>

          {subtitle && (
            <p className="mt-2 text-gray-600 dark:text-gray-400 max-w-2xl mx-auto text-sm sm:text-base">
              {subtitle}
            </p>
          )}
        </div>

        {/* content */}

        <div
          ref={layout === 'carousel' ? ref : undefined}
          {...(layout === 'carousel' ? handlers : {})}
          className={clsx(
            'mt-8',
            layout === 'carousel' &&
              'flex gap-4 overflow-x-auto cursor-grab active:cursor-grabbing select-none pb-4 no-scrollbar',
            layout === 'grid' &&
              'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5'
          )}
        >
          {isLoading
            ? Array.from({ length: 8 }).map((_, i) => (
                <SkeletonCard key={i} layout={layout} />
              ))
            : icons.map((item) => (
                <IconCard key={item.id} item={item} layout={layout} />
              ))}
        </div>

        {/* view all */}

        {hasContent && viewAllLink && (
          <div className="text-center mt-10">
            <Link
              href={viewAllLink}
              className="inline-flex items-center gap-2 bg-gray-900 text-white px-6 py-3 rounded-full hover:scale-105 transition"
            >
              <FiGrid />
              View All
            </Link>
          </div>
        )}
      </div>
    </section>
  )
}

export default CategoryGridComponent
