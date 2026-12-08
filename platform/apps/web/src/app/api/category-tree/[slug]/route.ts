import { NextResponse } from 'next/server';
import { MOCK_CATEGORY_TREE } from '@/mocks/category-tree-mock';

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const node =
    MOCK_CATEGORY_TREE.find((c) => c.slug === slug) || MOCK_CATEGORY_TREE[0];

  return NextResponse.json({
    page: {
      featured: node?.preview || [],
    },
  });
}
