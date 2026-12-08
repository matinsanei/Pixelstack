import { NextResponse } from 'next/server';
import { MOCK_CATEGORY_TREE } from '@/mocks/category-tree-mock';

export async function GET() {
  return NextResponse.json({ data: MOCK_CATEGORY_TREE });
}
