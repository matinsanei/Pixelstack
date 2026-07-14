import { NextRequest, NextResponse } from 'next/server';
import { API_BASE_URL, forwardCookies, proxyHeaders } from '../../_helpers';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ variantId: string }> }
) {
  try {
    const { variantId } = await params;
    const body = await request.json();
    const { quantity } = body;

    if (quantity === undefined) {
      return NextResponse.json(
        { error: 'Missing required field: quantity' },
        { status: 400 }
      );
    }

    const encodedVariantId = encodeURIComponent(variantId);

    const response = await fetch(`${API_BASE_URL}/api/cart/items/${encodedVariantId}`, {
      method: 'PATCH',
      headers: proxyHeaders(request),
      body: JSON.stringify({ quantity }),
    });

    if (!response.ok) {
      let errorData;
      try { errorData = await response.json(); } catch { errorData = await response.text(); }
      console.error('Backend API error:', { status: response.status, error: errorData });
      return forwardCookies(response, { error: `Backend error: ${response.status}` });
    }

    const data = await response.json();
    return forwardCookies(response, data);
  } catch (error) {
    console.error('Error in cart items PATCH route:', error);
    return forwardCookies(new Response(null, { status: 500 }), { error: 'Internal server error' });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ variantId: string }> }
) {
  try {
    const { variantId } = await params;
    const encodedVariantId = encodeURIComponent(variantId);

    const response = await fetch(`${API_BASE_URL}/api/cart/items/${encodedVariantId}`, {
      method: 'DELETE',
      headers: proxyHeaders(request),
    });

    if (!response.ok) {
      let errorData;
      try { errorData = await response.json(); } catch { errorData = await response.text(); }
      console.error('Backend API error:', { status: response.status, error: errorData });
      return forwardCookies(response, { error: `Backend error: ${response.status}` });
    }

    const data = await response.json();
    return forwardCookies(response, data);
  } catch (error) {
    console.error('Error in cart items DELETE route:', error);
    return forwardCookies(new Response(null, { status: 500 }), { error: 'Internal server error' });
  }
}
