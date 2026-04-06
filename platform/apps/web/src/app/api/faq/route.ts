import { NextResponse } from 'next/server';
import faqData from '@/data/faq.json';
import type { FAQData } from '@/shared/types/faq';

// GET /api/faq - Returns all FAQ data
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');
    const category = searchParams.get('category');

    let data: FAQData = faqData;

    // Filter by category if provided
    if (category && category !== 'all') {
      data = {
        ...data,
        faqs: data.faqs.filter(faq => faq.category === category)
      };
    }

    // Search if query provided
    if (query) {
      const searchTerm = query.toLowerCase();
      data = {
        ...data,
        faqs: data.faqs.filter(faq => 
          faq.question.toLowerCase().includes(searchTerm) ||
          faq.answer.toLowerCase().includes(searchTerm) ||
          faq.tags.some(tag => tag.toLowerCase().includes(searchTerm))
        )
      };
    }

    return NextResponse.json(data, {
      headers: {
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
      },
    });
  } catch (error) {
    console.error('FAQ API Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch FAQ data' },
      { status: 500 }
    );
  }
}

// POST /api/faq - Create new FAQ (admin only)
export async function POST(request: Request) {
  try {
    // TODO: Add authentication middleware
    // const session = await getServerSession();
    // if (!session?.user?.isAdmin) {
    //   return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    // }

    const body = await request.json();
    
    // Validate required fields
    if (!body.question || !body.answer || !body.category) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // TODO: Save to database
    // const newFaq = await db.faq.create({ data: body });

    return NextResponse.json(
      { message: 'FAQ created successfully', data: body },
      { status: 201 }
    );
  } catch (error) {
    console.error('FAQ Creation Error:', error);
    return NextResponse.json(
      { error: 'Failed to create FAQ' },
      { status: 500 }
    );
  }
}
