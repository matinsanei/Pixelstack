import { NextResponse } from 'next/server';
import { MOCK_PRODUCTS } from '@/mocks/products-mock';

export async function POST(req: Request) {
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const filter = body?.filter || {};
  const sortBy = body?.sortBy || {};
  let list = [...MOCK_PRODUCTS];

  if (typeof filter.search === 'string' && filter.search.trim()) {
    const q = filter.search.trim().toLowerCase();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q),
    );
  }

  if (Array.isArray(filter.categories) && filter.categories.length > 0) {
    const allowed = new Set(filter.categories.map((c: any) => String(c).toLowerCase()));
    const filtered = list.filter(
      (p) =>
        p.category &&
        (allowed.has(String((p.category as any).id || '').toLowerCase()) ||
          allowed.has(String(p.category.slug).toLowerCase())),
    );
    if (filtered.length > 0) list = filtered;
  }

  if (filter.price?.gte != null) {
    list = list.filter((p) => p.price >= Number(filter.price.gte));
  }
  if (filter.price?.lte != null) {
    list = list.filter((p) => p.price <= Number(filter.price.lte));
  }

  if (sortBy?.field === 'PRICE') {
    list.sort((a, b) =>
      sortBy.direction === 'DESC' ? b.price - a.price : a.price - b.price,
    );
  }

  return NextResponse.json({
    data: {
      products: list,
      pageInfo: {
        hasNextPage: false,
        endCursor: null,
      },
    },
  });
}
