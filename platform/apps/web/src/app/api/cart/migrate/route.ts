import { NextRequest, NextResponse } from 'next/server';
import { API_BASE_URL, forwardCookies } from '../_helpers';

export async function POST(request: NextRequest) {
  if (process.env.NEXT_PUBLIC_MOCKED === '1') {
    return NextResponse.json({ success: true, migrated: false }, { status: 200 });
  }

  try {
    const cookie = request.headers.get('cookie') || '';
    const authorization = request.headers.get('authorization') || '';

    const response = await fetch(`${API_BASE_URL}/api/cart/migrate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookie,
        ...(authorization && { 'Authorization': authorization }),
      },
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error('Cart migrate error:', { status: response.status, error: errorData });
      return NextResponse.json({ success: true, migrated: false }, { status: 200 });
    }

    const data = await response.json();
    return forwardCookies(response, data);
  } catch (error) {
    return NextResponse.json({ success: true, migrated: false }, { status: 200 });
  }
}
