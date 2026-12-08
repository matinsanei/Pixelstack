import { NextRequest } from 'next/server';
import { API_BASE_URL, forwardCookies, proxyHeaders } from '../_helpers';

/**
 * POST /api/cart/voucher — Apply a Saleor voucher/promo code to the cart.
 * Forwards to the BFF which calls checkoutAddPromoCode and stores the
 * discount in the carts row. Returns the updated cart response.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const response = await fetch(`${API_BASE_URL}/api/cart/voucher`, {
      method: 'POST',
      headers: proxyHeaders(request),
      body: JSON.stringify(body),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      return forwardCookies(response, data);
    }

    return forwardCookies(response, data);
  } catch (error) {
    console.error('[CartVoucher] POST proxy error:', error);
    return forwardCookies(new Response(null, { status: 500 }), { error: 'Internal server error' });
  }
}

/**
 * DELETE /api/cart/voucher — Remove the active voucher from the cart.
 * Calls checkoutRemovePromoCode on the BFF side and clears the carts row.
 */
export async function DELETE(request: NextRequest) {
  try {
    const response = await fetch(`${API_BASE_URL}/api/cart/voucher`, {
      method: 'DELETE',
      headers: proxyHeaders(request),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      return forwardCookies(response, data);
    }

    return forwardCookies(response, data);
  } catch (error) {
    console.error('[CartVoucher] DELETE proxy error:', error);
    return forwardCookies(new Response(null, { status: 500 }), { error: 'Internal server error' });
  }
}
