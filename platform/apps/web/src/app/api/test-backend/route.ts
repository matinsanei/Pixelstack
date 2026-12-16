import { NextResponse } from 'next/server';
import { logger } from '@/lib/logger';

const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';

export async function GET() {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  try {
    logger.log('Testing backend connectivity to:', API_BASE_URL);

    const response = await fetch(`${API_BASE_URL}/api/cart`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    logger.log('Backend test response status:', response.status);

    if (!response.ok) {
      return NextResponse.json(
        {
          error: 'Backend is not accessible',
          status: response.status,
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      message: 'Backend is accessible',
      status: response.status,
    });
  } catch (error) {
    logger.error('Backend connectivity test failed:', error);
    return NextResponse.json(
      {
        error: 'Backend connectivity test failed',
      },
      { status: 503 }
    );
  }
}
