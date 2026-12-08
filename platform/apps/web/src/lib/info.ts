import { PUBLIC_API_URL, INTERNAL_API_URL } from '@/config/domains';

const IS_SERVER = typeof window === 'undefined';
const API_BASE_URL = IS_SERVER
  ? process.env.API_BASE_URL || INTERNAL_API_URL || PUBLIC_API_URL
  : process.env.NEXT_PUBLIC_API_URL || PUBLIC_API_URL;

export interface InfoSection {
  title: string;
  content: string;
}

export interface InfoDoc {
  title?: string;
  slug?: string;
  content?: unknown;
  seoTitle?: string;
  seoDescription?: string;
}

/**
 * CMS-first information page (about/faq/terms/…). Returns the published
 * tenant doc or null (caller renders neutralized static fallback).
 * Cached 10 min at the fetch layer; purged on publish via revalidate hook.
 */
export async function fetchInfoPage(slug: string): Promise<InfoDoc | null> {
  try {
    const res = await fetch(
      `${API_BASE_URL}/api/info/${encodeURIComponent(slug)}`,
      { next: { revalidate: 600 } },
    );
    if (!res.ok) return null;
    const data = await res.json();
    return (data?.data as InfoDoc) || null;
  } catch {
    return null;
  }
}

/** Extract [{title, content}] sections from an info doc's JSON content. */
export function infoSections(doc: InfoDoc | null): InfoSection[] | null {
  const c = doc?.content as any;
  const arr = Array.isArray(c) ? c : c?.sections;
  if (!Array.isArray(arr) || arr.length === 0) return null;
  const out = arr
    .filter((s) => s && typeof s.title === 'string')
    .map((s) => ({ title: s.title, content: String(s.content ?? '') }));
  return out.length ? out : null;
}
