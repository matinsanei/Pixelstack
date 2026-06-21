/**
 * Extracts the LCP hero image URL and dimensions from a CMS layout array
 * so the Server Component can render a server-side <img> for instant LCP.
 */

interface MediaObject {
  url?: string;
  width?: number;
  height?: number;
  formats?: {
    large?: { url: string; width?: number; height?: number };
    medium?: { url: string; width?: number; height?: number };
    thumbnail?: { url: string; width?: number; height?: number };
  };
}

interface HeroSlide {
  image?: MediaObject[];
  desktopImage?: MediaObject[];
}

// eslint-disable-next-line @typescript-eslint/no-any
function bestUrl(media: MediaObject | undefined, prefer: 'large' | 'medium'): string | null {
  if (!media) return null;
  const fmt = media.formats?.[prefer]?.url ?? media.url;
  return fmt || null;
}

function bestDims(media: MediaObject | undefined, prefer: 'large' | 'medium'): { w: number; h: number } | null {
  if (!media) return null;
  const fmt = media.formats?.[prefer];
  if (fmt?.width && fmt?.height) return { w: fmt.width, h: fmt.height };
  if (media.width && media.height) return { w: media.width, h: media.height };
  return null;
}

export interface HeroPreloadInfo {
  mobileUrl: string | null;
  desktopUrl: string | null;
  mobileWidth: number;
  mobileHeight: number;
  desktopWidth: number;
  desktopHeight: number;
}

// eslint-disable-next-line @typescript-eslint/no-any
export function extractHeroInfo(layout: any[]): HeroPreloadInfo {
  const empty: HeroPreloadInfo = {
    mobileUrl: null, desktopUrl: null,
    mobileWidth: 1200, mobileHeight: 400,
    desktopWidth: 1920, desktopHeight: 600,
  };
  if (!Array.isArray(layout)) return empty;

  // eslint-disable-next-line @typescript-eslint/no-any
  const heroBlock = layout.find((b: any) => b?.__component === 'blocks.hero-carousel');
  if (!heroBlock) return empty;

  const firstSlide: HeroSlide | undefined = heroBlock.heroslider?.[0];
  if (!firstSlide) return empty;

  const mobileMedia = firstSlide.image?.[0];
  const desktopMedia = firstSlide.desktopImage?.[0] ?? mobileMedia;

  const mobileDims = bestDims(mobileMedia, 'medium');
  const desktopDims = bestDims(desktopMedia, 'large');

  // HeroSection renders desktopMedia.url (the original full-resolution image).
  // Preload must match exactly so the browser reuses the cached download.
  const baseUrl = desktopMedia?.url ?? null;

  return {
    mobileUrl: baseUrl,
    desktopUrl: baseUrl,
    mobileWidth: mobileDims?.w ?? 750,
    mobileHeight: mobileDims?.h ?? 422,
    desktopWidth: desktopDims?.w ?? 1000,
    desktopHeight: desktopDims?.h ?? 563,
  };
}

export interface HeroPreloadUrls {
  mobile: string | null;
  desktop: string | null;
}

// eslint-disable-next-line @typescript-eslint/no-any
export function extractHeroPreloadUrls(layout: any[]): HeroPreloadUrls {
  const info = extractHeroInfo(layout);
  return { mobile: info.mobileUrl, desktop: info.desktopUrl };
}
