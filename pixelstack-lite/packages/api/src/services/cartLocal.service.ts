// Cart local service stub - not needed in lite mode (no Saleor)
import { logger } from '../utils/logger.js';

export async function addItem(_owner: any, _variantId: string, _quantity: number) {
  logger.warn('[CartLocal] Cart not available in lite mode');
  return [];
}

export async function updateItemQuantity(_owner: any, _variantId: string, _quantity: number) {
  return [];
}

export async function removeItem(_owner: any, _variantId: string) {
  return [];
}

export async function getCart(_owner: any) {
  return { id: 'stub', items: [] };
}

export async function clearCart(_owner: any) {
  return [];
}
