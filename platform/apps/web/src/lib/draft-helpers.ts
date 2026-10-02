import { draftMode } from 'next/headers';
import { cookies } from 'next/headers';
import { PUBLIC_API_URL, INTERNAL_API_URL } from '@/config/domains';

const IS_SERVER = typeof window === 'undefined';
const API_BASE_URL = IS_SERVER
  ? process.env.API_BASE_URL || INTERNAL_API_URL || PUBLIC_API_URL
  : process.env.NEXT_PUBLIC_API_URL || PUBLIC_API_URL;

async function getPreviewToken(): Promise<string | null> {
  try {
    const draft = await draftMode();
    if (!draft.isEnabled) return null;
    const cookieStore = await cookies();
    return cookieStore.get('preview_secret')?.value || null;
  } catch {
    return null;
  }
}

function normalizeToArray(data: any): any[] | null {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.data)) return data.data;
  if (data && Array.isArray(data.layout)) return data.layout;
  if (data && Array.isArray(data.blocks)) return data.blocks;
  return null;
}

export async function fetchLayoutForPreview(
  slug: string,
  opts?: { cms?: string; collection?: string },
): Promise<any[] | null> {
  const token = await getPreviewToken();
  if (!token) return null;

  // Payload CMS drafts (Live Preview from payload-cms admin) use the
  // Custom API Payload preview endpoint; everything else stays on Strapi.
  const endpoint =
    opts?.cms === 'payload' && opts?.collection
      ? `${API_BASE_URL}/api/layout/payload/preview/${opts.collection}/${slug}`
      : `${API_BASE_URL}/api/layout/preview/page/${slug}`;

  try {
    const response = await fetch(endpoint, {
      cache: 'no-store',
      headers: {
        'X-Preview-Token': token,
        Accept: 'application/json',
      },
    });

    if (!response.ok) return null;
    const data = await response.json();
    return normalizeToArray(data);
  } catch (error) {
    console.error('Preview layout fetch error:', error);
    return null;
  }
}

export async function fetchProductLayoutForPreview(productSlug: string): Promise<any[] | null> {
  const token = await getPreviewToken();
  if (!token) return null;

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/layout/preview/product/${productSlug}`,
      {
        cache: 'no-store',
        headers: {
          'X-Preview-Token': token,
          Accept: 'application/json',
        },
      }
    );

    if (!response.ok) return null;
    const data = await response.json();
    return normalizeToArray(data);
  } catch (error) {
    console.error('Preview product layout fetch error:', error);
    return null;
  }
}

export async function fetchPostForPreview(slug: string): Promise<any | null> {
  const token = await getPreviewToken();
  if (!token) return null;

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/blog/preview/${slug}`,
      {
        cache: 'no-store',
        headers: {
          'X-Preview-Token': token,
          Accept: 'application/json',
        },
      }
    );

    if (!response.ok) return null;
    return await response.json();
  } catch (error) {
    console.error('Preview post fetch error:', error);
    return null;
  }
}
