// src/api/payment/payment.constants.ts
// Central constants for payment routes — extracted from the monolithic
// payment.routes.ts to keep the router thin and testable.

export const DOMAIN = process.env.DOMAIN_NAME || '';
export const FRONTEND_URL = process.env.FRONTEND_URL || (DOMAIN ? `https://${DOMAIN}` : '');

export const SAFE_ERROR_MESSAGES: Record<string, string> = {
  'Cart is empty': 'Cart is empty',
  'gatewaySlug is required': 'Payment method is required',
  'orderId and gatewayId are required': 'Missing required fields',
  'txId is required': 'Transaction ID is required',
  'No active cart session found': 'No active cart session found',
  'Invalid payment amount': 'Invalid payment amount',
  'Insufficient stock': 'One or more items are out of stock. Please review your cart.',
  'Insufficient stock for the line.': 'One or more items are out of stock. Please review your cart.',
};

export function safeErrorMessage(error: any): string {
  if (error.statusCode) return error.message;
  return SAFE_ERROR_MESSAGES[error.message] || 'An unexpected error occurred';
}
