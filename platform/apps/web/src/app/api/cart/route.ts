import { NextRequest, NextResponse } from 'next/server';
import { API_BASE_URL, forwardCookies, proxyHeaders } from './_helpers';

const MOCK_CART = {
  id: 'mock-cart-guest',
  lines: [],
  subtotalPrice: { gross: { amount: 0, currency: 'IRT' } },
  totalPrice: { gross: { amount: 0, currency: 'IRT' } },
  shippingPrice: { gross: { amount: 0, currency: 'IRT' } },
  currency: 'IRT',
  isGuest: true,
};

export async function GET(request: NextRequest) {
  if (process.env.NEXT_PUBLIC_MOCKED === '1') {
    return NextResponse.json(MOCK_CART, { status: 200 });
  }

  try {
    const search = request.nextUrl.search || '';
    // Payment delivery tab needs live quote; cart page must stay instant
    const withShipping = search.includes('withShipping');
    const timeoutMs = withShipping ? 10000 : 5000;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const response = await fetch(`${API_BASE_URL}/api/cart${search}`, {
      method: 'GET',
      headers: proxyHeaders(request),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      if (response.status === 404) {
        return forwardCookies(response, { error: 'Cart not found' });
      }
      const errorData = await response.text();
      console.error('Backend API error:', { status: response.status, error: errorData });
      return NextResponse.json(MOCK_CART, { status: 200 });
    }

    const data = await response.json();
    return forwardCookies(response, data);
  } catch (error) {
    // If backend is unreachable or offline, return empty mock cart gracefully instead of 500
    return NextResponse.json(MOCK_CART, { status: 200 });
  }
}
