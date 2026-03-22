import api from './api';
import { CartLine, TransactionResponse, ApiError } from '@/types';

/**
 * Address entity used for shipping and billing within the checkout process.
 */
export interface Address {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

/**
 * Cart domain model representing the active checkout session.
 */
export interface Cart {
  id: string;
  items: CartLine[];
  shippingAddress: Address | null;
  billingAddress: Address | null;
  deliveryMethodId: string | null;
  email: string | null;
}

/**
 * Retrieve the current cart associated with the active session.
 * Returns null if no cart exists.
 */
export const getCart = async (): Promise<Cart | null> => {
  try {
    const response = await api.get('/cart');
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

/**
 * Update the shipping address associated with the current cart.
 */
export const updateAddress = async (address: Address): Promise<Cart> => {
  const response = await api.post('/cart/shipping-address', { address });
  return response.data;
};

/**
 * Set or update the delivery method for the current cart.
 */
export const updateDeliveryMethod = async (
  deliveryMethodId: string
): Promise<Cart> => {
  const response = await api.post('/cart/delivery-method', { deliveryMethodId });
  return response.data;
};

/**
 * Update the customer email associated with the cart.
 */
export const updateEmailOnCart = async (email: string): Promise<Cart> => {
  const response = await api.post('/cart/email', { email });
  return response.data;
};

/**
 * Initialize the payment transaction for the active cart.
 * Returns the payment provider transaction payload.
 */
export const initializeTransaction = async (): Promise<TransactionResponse> => {
  const response = await api.post('/cart/initialize-payment');
  return response.data;
};