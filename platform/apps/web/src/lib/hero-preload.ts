/**
 * Extracts the LCP hero image URLs from a CMS layout array so the
 * Server Component can emit <link rel="preload"> before any JS runs.
 *
 * Data shape expected from the API:
 *   block.__component === "blocks.hero-carousel"
 *   block.heroslider[0].image[0].url          (mobile)
 *   block.heroslider[0].desktopImage[0].url   (desktop, optional)
 */

interface MediaObject {
  url?: string;
  formats?: {
    large?: { url: string };
    medium?: { url: string };
  };
}

interface HeroSlide {
  image?: MediaObject[];
  desktopImage?: MediaObject[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function bestUrl(media: MediaObject | undefined, prefer: 'large' | 'medium'): string | null {
  if (!media) return null;
  const fmt = media.formats?.[prefer]?.url ?? media.url;
  return fmt || null;
}

export interface HeroPreloadUrls {
  mobile: string | null;
  desktop: string | null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function extractHeroPreloadUrls(layout: any[]): HeroPreloadUrls {
  if (!Array.isArray(layout)) return { mobile: null, desktop: null };

  const heroBlock = layout.find(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (b: any) => b?.__component === 'blocks.hero-carousel'
  );
  if (!heroBlock) return { mobile: null, desktop: null };

  const firstSlide: HeroSlide | undefined = heroBlock.heroslider?.[0];
  if (!firstSlide) return { mobile: null, desktop: null };

  const mobileMedia = firstSlide.image?.[0];
  const desktopMedia = firstSlide.desktopImage?.[0] ?? mobileMedia;

  return {
    mobile: bestUrl(mobileMedia, 'medium'),
    desktop: bestUrl(desktopMedia, 'large'),
  };
}
