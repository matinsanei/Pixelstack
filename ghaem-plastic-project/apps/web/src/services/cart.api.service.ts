import api from './api';
import { CartLine, TransactionResponse, ApiError } from '@/types';

// تعریف انواع برای آدرس و سبد خرید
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

// دریافت اطلاعات سبد خرید
export const getCart = async (): Promise<Cart | null> => {
  try {
    const response = await api.get('/cart');
    return response.data;
  } catch (error: unknown) {
    const apiError: ApiError = error instanceof Error 
      ? { message: error.message, response: undefined } 
      : { message: (error as ApiError).response?.data?.message || 'Failed to fetch cart.', response: (error as ApiError).response };
    if (apiError.response?.status === 404) return null;
    throw new Error(apiError.message);
  }
};

// آپدیت آدرس
export const updateAddress = async (address: Address): Promise<Cart> => {
  const response = await api.post('/cart/shipping-address', { address });
  return response.data;
};

// آپدیت روش ارسال
export const updateDeliveryMethod = async (deliveryMethodId: string): Promise<Cart> => {
  const response = await api.post('/cart/delivery-method', { deliveryMethodId });
  return response.data;
};

// آپدیت ایمیل کاربر در سبد خرید
export const updateEmailOnCart = async (email: string): Promise<Cart> => {
  const response = await api.post('/cart/email', { email });
  return response.data;
};

// شروع فرآیند پرداخت
export const initializeTransaction = async (): Promise<TransactionResponse> => {
  const response = await api.post('/cart/initialize-payment');
  return response.data;
};