import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import { getStrapiMediaUrl } from '../../lib/strapi';

/**
 * ------------------------------------------------------------
 * Brand Slider Component (Enterprise UI Component)
 * PixelStack — Stateless, Performant, RTL‑Aware Carousel
 * ------------------------------------------------------------
 */

/* Types */
interface MediaObject {
  url: string;
}

interface BrandLogo {
  id: string | number;
  name?: string;
  logo: MediaObject[] | MediaObject;
  link?: string;
}

interface BrandSliderProps {
  title: string;
  BrandLogo?: BrandLogo[];
}

/* Normalize Strapi Media Object */
const getStrapiMedia = (mediaObject: MediaObject[] | MediaObject): string => {
  const image = Array.isArray(mediaObject) ? mediaObject[0] : mediaObject;
  if (!image?.url) return '/path/to/fallback-logo.png';
  return getStrapiMediaUrl(image.url) || '/path/to/fallback-logo.png';
};

const BrandSlider: React.FC<BrandSliderProps> = ({ title, BrandLogo: brands = [] }) => {
  const [emblaRef] = useEmblaCarousel(
    {
      loop: true,
      align: 'center',
      direction: 'rtl',
      slidesToScroll: 1,
      skipSnaps: false,
    },
    [Autoplay({ delay: 3000, stopOnInteraction: false })]
  );

  if (!brands || brands.length === 0) return null;

  return (
    <section className="py-6 bg-white rounded-3xl shadow-md hover:shadow-xl transition-all duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl font-bold text-gray-800 text-center mb-8">{title}</h2>

        <div className="embla overflow-hidden rounded-3xl" ref={emblaRef}>
          <div className="embla__container flex gap-0">
            {brands.map((brand) => (
              <div
                key={brand.id}
                className="embla__slide flex-[0_0_50%] sm:flex-[0_0_33.33%] md:flex-[0_0_25%] lg:flex-[0_0_20%] min-w-0 rounded-2xl shadow-md hover:shadow-xl transition-all duration-300"
              >
                <Link
                  href={brand.link || '#'}
                  className="block h-16 relative rounded-lg transition-all duration-300 hover:scale-105 hover:shadow-xl"
                >
                  <Image
                    src={getStrapiMedia(brand.logo)}
                    alt={brand.name || 'Brand logo'}
                    className="object-contain rounded-lg"
                    fill
                    sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 20vw"
                    onError={(e: React.SyntheticEvent<HTMLImageElement, Event>) => {
                      (e.target as HTMLImageElement).src = '/path/to/fallback-logo.png';
                    }}
                  />
                </Link>
              </div>
            ))}
          </div>
        </div>

      </div>
    </section>
  );
};

export default React.memo(BrandSlider);