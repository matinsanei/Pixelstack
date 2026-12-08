import api from '@/services/api';
import { CartLine, TransactionResponse, ApiError } from '@/shared/types';

export interface Address {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

export interface Cart {
  id: string;
  items: CartLine[];
  shippingAddress: Address | null;
  billingAddress: Address | null;
  deliveryMethodId: string | null;
  email: string | null;
}

export const getCart = async (): Promise<Cart | null> => {
  try {
    const response = await api.get('/api/cart');
    return response.data;
  } catch (error: unknown) {
    const apiError: ApiError =
      error instanceof Error
        ? { message: error.message, response: undefined }
        : {
            message:
              (error as ApiError).response?.data?.message ||
              'Unable to retrieve cart.',
            response: (error as ApiError).response,
          };

    if (apiError.response?.status === 404) {
      return null;
    }

    throw new Error(apiError.message);
  }
};

export const addToCart = async (
  variantId: string,
  quantity: number,
  channel: string
): Promise<CartLine[]> => {
  const response = await api.post('/api/cart/items', { variantId, quantity, channel });
  return response.data?.items || response.data;
};

export const updateCartItem = async (
  variantId: string,
  quantity: number
): Promise<CartLine[]> => {
  const response = await api.patch(`/api/cart/items/${variantId}`, { quantity });
  return response.data?.items || response.data;
};

export const removeCartItem = async (
  variantId: string
): Promise<CartLine[]> => {
  const response = await api.delete(`/api/cart/items/${variantId}`);
  return response.data?.items || response.data;
};

export const updateAddress = async (address: Address): Promise<Cart> => {
  const response = await api.post('/api/cart/shipping-address', { address });
  return response.data;
};

export const updateDeliveryMethod = async (
  deliveryMethodId: string
): Promise<Cart> => {
  const response = await api.post('/api/cart/delivery-method', { deliveryMethodId });
  return response.data;
};

export const updateEmailOnCart = async (email: string): Promise<Cart> => {
  const response = await api.post('/api/cart/email', { email });
  return response.data;
};

export const initializeTransaction = async (): Promise<TransactionResponse> => {
  const response = await api.post('/api/cart/checkout');
  return response.data;
};
