import { draftMode } from 'next/headers';
import { PUBLIC_API_URL, INTERNAL_API_URL } from '@/config/domains';

const IS_SERVER = typeof window === 'undefined';
const API_BASE_URL = IS_SERVER
  ? process.env.API_BASE_URL || INTERNAL_API_URL || PUBLIC_API_URL
  : process.env.NEXT_PUBLIC_API_URL || PUBLIC_API_URL;

export interface PreviewProof {
  /** Signed-preview fields (from ?cms=payload&collection=..&t=..&exp=..&sig=..). */
  cms?: string;
  collection?: string;
  t?: string;
  exp?: string;
  sig?: string;
}

function proofHeaders(proof?: PreviewProof): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (proof?.t) headers['X-Preview-T'] = proof.t;
  if (proof?.collection) headers['X-Preview-Collection'] = proof.collection;
  if (proof?.exp) headers['X-Preview-Exp'] = proof.exp;
  if (proof?.sig) headers['X-Preview-Sig'] = proof.sig;
  return headers;
}

async function previewEnabled(): Promise<boolean> {
  try {
    const draft = await draftMode();
    return draft.isEnabled;
  } catch {
    return false;
  }
}

function normalizeToArray(data: any): any[] | null {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.data)) return data.data;
  if (data && Array.isArray(data.layout)) return data.layout;
  if (data && Array.isArray(data.blocks)) return data.blocks;
  return null;
}

function hasProof(proof?: PreviewProof): boolean {
  return Boolean(proof?.t && proof?.sig && proof?.exp);
}

/**
 * Payload draft layout for Live Preview (server-to-server, signed).
 * Returns null unless draftMode is on AND a complete signature proof was
 * supplied — the custom-api re-verifies the HMAC, so a tampered proof
 * simply yields null (the page falls back to the published layout).
 */
export async function fetchLayoutForPreview(
  slug: string,
  proof?: PreviewProof,
): Promise<any[] | null> {
  if (!(await previewEnabled())) return null;
  if (proof?.cms && proof.cms !== 'payload') return null;
  if (!hasProof(proof)) return null;
  const collection = proof?.collection || 'pages';

  const endpoint =
    `${API_BASE_URL}/api/layout/payload/preview/${collection}/${slug}`;

  try {
    const response = await fetch(endpoint, {
      cache: 'no-store',
      headers: {
        ...proofHeaders(proof),
        'X-Preview-Slug': slug,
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

export async function fetchProductLayoutForPreview(
  productSlug: string,
  proof?: PreviewProof,
): Promise<any[] | null> {
  if (!(await previewEnabled())) return null;
  if (!hasProof(proof)) return null;

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/layout/payload/preview/product-pages/${productSlug}`,
      {
        cache: 'no-store',
        headers: {
          ...proofHeaders({ ...proof, collection: 'product-pages' }),
          'X-Preview-Slug': productSlug,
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

export async function fetchPostForPreview(
  slug: string,
  proof?: PreviewProof,
): Promise<any | null> {
  if (!(await previewEnabled())) return null;
  if (!hasProof(proof)) return null;

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/blog/preview/${slug}`,
      {
        cache: 'no-store',
        headers: {
          ...proofHeaders({ ...proof, collection: 'posts' }),
          'X-Preview-Slug': slug,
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
