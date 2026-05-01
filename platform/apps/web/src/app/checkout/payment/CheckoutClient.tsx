// app/checkout/payment/CheckoutClient.tsx
"use client";

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import Button from '@/shared/ui/Button';
import PhoneVerificationForm from '@/app/checkout/payment/PhoneVerificationForm';
import { CartData, AddressData } from '@/shared/types';
import Input from '@/shared/ui/Input';
import { useAuth } from '@/core/providers/AuthContext';
import Icon from '@/shared/ui/AppIcon';
import { Stepper, StepperStep } from '@/shared/ui/Stepper'; // Assume we have a Stepper component
import { Tooltip } from '@/shared/ui/Tooltip'; // Assume Tooltip component
import { Progress } from '@/shared/ui/Progress'; // Assume Progress bar component

// Lazy load Confetti - only loads when needed (on success)
const Confetti = dynamic(() => import('react-confetti'), { ssr: false });

// Sub-components with enhanced UX
interface ShippingAddressFormProps {
  onAddressUpdate: (address: AddressData) => void;
  loading: boolean;
}

const ShippingAddressForm: React.FC<ShippingAddressFormProps> = ({ onAddressUpdate, loading }) => {
  const [address, setAddress] = useState<AddressData>({
    firstName: '',
    lastName: '',
    streetAddress1: '',
    city: '',
    postalCode: '',
    country: 'IR',
    phone: '',
  });

  const [errors, setErrors] = useState<Partial<AddressData>>({});

  const validate = () => {
    const newErrors: Partial<AddressData> = {};
    if (!address.firstName) newErrors.firstName = 'First name is required';
    if (!address.lastName) newErrors.lastName = 'Last name is required';
    if (!address.city) newErrors.city = 'City is required';
    if (!address.phone || !/^\d{11}$/.test(address.phone)) newErrors.phone = 'Enter a valid phone number (11 digits)';
    if (!address.streetAddress1) newErrors.streetAddress1 = 'Exact address is required';
    if (!address.postalCode || !/^\d{10}$/.test(address.postalCode)) newErrors.postalCode = 'Enter a valid postal code (10 digits)';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setAddress({ ...address, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: '' });
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (validate()) {
      onAddressUpdate(address);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-surface p-6 rounded-lg shadow-lg border border-border overflow-hidden opacity-0 animate-fade-in-up"
      style={{ animationDuration: '500ms' }}
    >
      <h2 className="text-lg font-semibold text-text-primary mb-4 flex items-center">
        <Icon name="MapPin" size={20} className="ml-2 text-primary-600" />
        1. Shipping Address
      </h2>
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-text-secondary">First Name</label>
            <Input
              type="text"
              name="firstName"
              value={address.firstName}
              onChange={handleChange}
              className="w-full mt-1 transition-all duration-300 focus:ring-2 focus:ring-primary-500"
              required
            />
            {errors.firstName && <p className="text-error-500 text-xs mt-1">{errors.firstName}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-text-secondary">Last Name</label>
            <Input
              type="text"
              name="lastName"
              value={address.lastName}
              onChange={handleChange}
              className="w-full mt-1 transition-all duration-300 focus:ring-2 focus:ring-primary-500"
              required
            />
            {errors.lastName && <p className="text-error-500 text-xs mt-1">{errors.lastName}</p>}
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-text-secondary">City</label>
            <Input
              type="text"
              name="city"
              value={address.city}
              onChange={handleChange}
              className="w-full mt-1 transition-all duration-300 focus:ring-2 focus:ring-primary-500"
              required
            />
            {errors.city && <p className="text-error-500 text-xs mt-1">{errors.city}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-text-secondary">Phone Number (for coordination)</label>
            <Tooltip content="Phone number is used for order notifications">
              <Input
                type="tel"
                name="phone"
                value={address.phone}
                onChange={handleChange}
                className="w-full mt-1 transition-all duration-300 focus:ring-2 focus:ring-primary-500"
                required
                dir="ltr"
              />
            </Tooltip>
            {errors.phone && <p className="text-error-500 text-xs mt-1">{errors.phone}</p>}
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-text-secondary">Exact Address</label>
          <textarea
            name="streetAddress1"
            value={address.streetAddress1}
            onChange={handleChange}
            className="w-full mt-1 p-2 border border-border rounded-md transition-all duration-300 focus:ring-2 focus:ring-primary-500 resize-none"
            rows={3}
            required
            placeholder="Example: Main Street, alley, No. 5, Unit 2"
          ></textarea>
          {errors.streetAddress1 && <p className="text-error-500 text-xs mt-1">{errors.streetAddress1}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-text-secondary">Postal Code</label>
          <Input
            type="text"
            name="postalCode"
            value={address.postalCode}
            onChange={handleChange}
            className="w-full mt-1 transition-all duration-300 focus:ring-2 focus:ring-primary-500"
            required
            dir="ltr"
            maxLength={10}
          />
          {errors.postalCode && <p className="text-error-500 text-xs mt-1">{errors.postalCode}</p>}
        </div>
        <Button type="submit" variant="secondary" fullWidth disabled={loading} className="transition-transform duration-300 hover:scale-105">
          {loading ? 'Saving...' : 'Confirm and Save Address'}
        </Button>
      </div>
    </form>
  );
};

interface DeliveryMethod {
  id: string;
  name: string;
  price: { amount: number };
}

interface DeliveryMethodsProps {
  checkout: CartData | null;
  onSelect: (deliveryMethodId: string) => void;
  loading: boolean;
}

const DeliveryMethods: React.FC<DeliveryMethodsProps> = ({ checkout, onSelect, loading }) => {
  const formatPrice = (price: { amount: number }) => {
    return new Intl.NumberFormat('fa-IR').format(price.amount);
  };

  if (!checkout?.availableShippingMethods?.length) {
    return (
      <div
        className="bg-surface p-6 rounded-lg shadow-lg border border-border text-center opacity-0 animate-scale-in"
        style={{ animationDuration: '300ms' }}
      >
        <p className="text-text-secondary">Please enter your address first to see delivery methods.</p>
      </div>
    );
  }

  return (
    <div
      className="bg-surface p-6 rounded-lg shadow-lg border border-border opacity-0 animate-fade-in-up"
      style={{ animationDuration: '500ms', animationDelay: '200ms' }}
    >
      <h2 className="text-lg font-semibold text-text-primary mb-4 flex items-center">
        <Icon name="Truck" size={20} className="ml-2 text-primary-600" />
        3. Delivery Method
      </h2>
      <div className="space-y-3">
        {checkout.availableShippingMethods.map((method: DeliveryMethod) => (
          <div
            key={method.id}
            className="flex items-center p-3 border border-border rounded-md cursor-pointer transition-all duration-300 has-[:checked]:border-primary-500 has-[:checked]:bg-primary-50 hover:bg-primary-50/50 hover:scale-[1.02]"
            onClick={() => onSelect(method.id)}
          >
            <input
              type="radio"
              id={method.id}
              name="delivery-method"
              value={method.id}
              checked={checkout.deliveryMethod?.id === method.id}
              onChange={() => onSelect(method.id)}
              disabled={loading}
              className="form-radio text-primary-600"
            />
            <label htmlFor={method.id} className="mr-3 flex justify-between w-full text-text-primary">
              <span>{method.name}</span>
              <span className="font-semibold">{formatPrice(method.price)} Toman</span>
            </label>
          </div>
        ))}
      </div>
    </div>
  );
};

interface PaymentMethodsProps {
  selectedMethod: string;
  setSelectedMethod: (method: string) => void;
}

const PaymentMethods: React.FC<PaymentMethodsProps> = ({ selectedMethod, setSelectedMethod }) => (
  <div
    className="bg-surface p-6 rounded-lg shadow-lg border border-border opacity-0 animate-fade-in-up"
    style={{ animationDuration: '500ms', animationDelay: '300ms' }}
  >
    <h2 className="text-lg font-semibold text-text-primary mb-4 flex items-center">
      <Icon name="CreditCard" size={20} className="ml-2 text-primary-600" />
      4. Payment Method
    </h2>
    <div className="space-y-3">
      <div
        className="flex items-center p-3 border border-border rounded-md cursor-pointer transition-all duration-300 has-[:checked]:border-primary-500 has-[:checked]:bg-primary-50 hover:bg-primary-50/50 hover:scale-[1.02]"
        onClick={() => setSelectedMethod('card')}
      >
        <input
          type="radio"
          id="credit-card"
          name="payment"
          value="card"
          className="form-radio text-primary-600"
          checked={selectedMethod === 'card'}
          onChange={() => setSelectedMethod('card')}
        />
        <label htmlFor="credit-card" className="mr-3 text-text-primary">Online Payment (Secure Gateway)</label>
      </div>
      <div
        className="flex items-center p-3 border border-border rounded-md cursor-pointer transition-all duration-300 has-[:checked]:border-primary-500 has-[:checked]:bg-primary-50 hover:bg-primary-50/50 hover:scale-[1.02]"
        onClick={() => setSelectedMethod('cod')}
      >
        <input
          type="radio"
          id="cash-on-delivery"
          name="payment"
          value="cod"
          className="form-radio text-primary-600"
          checked={selectedMethod === 'cod'}
          onChange={() => setSelectedMethod('cod')}
        />
        <label htmlFor="cash-on-delivery" className="mr-3 text-text-primary">Cash on Delivery (for some areas)</label>
      </div>
    </div>
  </div>
);

interface OrderSummaryProps {
  checkout: CartData | null;
}

const OrderSummary: React.FC<OrderSummaryProps> = ({ checkout }) => {
  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('fa-IR').format(price);
  };

  if (!checkout) return null;

  return (
    <div
      className="bg-surface p-6 rounded-b-lg shadow-lg border border-t-0 border-border sticky top-4 opacity-0 animate-scale-in"
      style={{ animationDuration: '500ms' }}
    >
      <h2 className="text-lg font-semibold text-text-primary mb-4 flex items-center">
        <Icon name="ShoppingBag" size={20} className="ml-2 text-primary-600" />
        Order Summary
      </h2>
      <div className="space-y-3 text-sm">
        <div className="flex justify-between">
          <span className="text-text-secondary">Subtotal</span>
          <span className="font-medium">{formatPrice(checkout.subtotalPrice.gross.amount)} Toman</span>
        </div>
        <div className="flex justify-between">
          <span className="text-text-secondary">Shipping Cost</span>
          <span className="font-medium">{formatPrice(checkout.shippingPrice.gross.amount)} Toman</span>
        </div>
        <div className="flex justify-between text-base font-bold text-text-primary pt-3 border-t border-border">
          <span>Total Amount</span>
          <span>{formatPrice(checkout.totalPrice.gross.amount)} Toman</span>
        </div>
      </div>
    </div>
  );
};

const CheckoutClient: React.FC = () => {
  const router = useRouter();
  const { user, isLoading: isAuthLoading } = useAuth();

  const [paymentMethod, setPaymentMethod] = useState('card');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [isAddressSubmitted, setIsAddressSubmitted] = useState(false);
  const [addressPhone, setAddressPhone] = useState('');
  const [cart, setCart] = useState<CartData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [emailUpdating, setEmailUpdating] = useState(false);
  const [transactionLoading, setTransactionLoading] = useState(false);
  const [deliveryUpdating, setDeliveryUpdating] = useState(false);
  const [addressUpdating, setAddressUpdating] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [showConfetti, setShowConfetti] = useState(false);

  // Function to get checkoutId from cookie or localStorage
  const getCheckoutId = () => {
    const cookieCheckoutId = document.cookie.split('; ').find(row => row.startsWith('checkoutId='))?.split('=')[1];
    return cookieCheckoutId || (typeof window !== 'undefined' ? localStorage.getItem('checkoutId') : null);
  };

  // Fetch cart data
  const fetchCart = useCallback(async () => {
    const checkoutId = getCheckoutId();
    if (!checkoutId) {
      setCart(null);
      setLoading(false);
      setError('No shopping cart found.');
      return;
    }
    setLoading(true);
    try {
      // ✅ FIX: Using public address in browser
      const API_BASE_URL = typeof window !== 'undefined'
        ? (process.env.NEXT_PUBLIC_API_URL || 'https://api.pixelstack.cloud')
        : (process.env.API_BASE_URL || 'http://custom-api:3000');
      const response = await fetch(`${API_BASE_URL}/api/cart?checkoutId=${checkoutId}`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('No shopping cart found. Please add a product to your cart first.');
        }
        throw new Error('Error retrieving shopping cart');
      }
      const data: CartData = await response.json();
      setCart(data);
      setLoading(false);
      setError(null);
    } catch (e: unknown) {
      setError((e as Error).message || 'Error retrieving cart information');
      setLoading(false);
      setCart(null);
    }
  }, []);

  // Initial fetch
  useEffect(() => {
    if (!isAuthLoading) {
      fetchCart();
    }
  }, [isAuthLoading, fetchCart]);

  // Check if phone verification is required
  const isPhoneVerificationRequired = useMemo(() => {
    if (!user) return true;
    return !user.authMethods?.phone?.verified;
  }, [user]);

  const handleAddressUpdate = async (address: AddressData) => {
    setAddressPhone(address.phone);
    setAddressUpdating(true);
    try {
      if (user?.authMethods?.email?.email && cart?.email !== user.authMethods.email.email) {
        setEmailUpdating(true);
        const emailResponse = await fetch('/api/cart/email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: user.authMethods.email.email }),
          credentials: 'include',
        });
        if (!emailResponse.ok) {
          throw new Error('Error updating email');
        }
        setEmailUpdating(false);
      }
      const addressResponse = await fetch('/api/cart/shipping-address', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address }),
        credentials: 'include',
      });
      if (!addressResponse.ok) {
        throw new Error('Error saving address');
      }
      const data = await addressResponse.json();
      setCart(data);
      setIsAddressSubmitted(true);
      setCurrentStep(2); // Move to next step
    } catch (e: unknown) {
      setPaymentError((e as Error).message || 'Error saving address or email');
    } finally {
      setAddressUpdating(false);
      setEmailUpdating(false);
    }
  };

  const handlePhoneVerified = () => {
    fetchCart();
    setCurrentStep(3); // Move to delivery after verification
  };

  const handleSelectDeliveryMethod = async (deliveryMethodId: string) => {
    setDeliveryUpdating(true);
    try {
      const response = await fetch('/api/cart/delivery-method', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deliveryMethodId }),
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error('Error selecting delivery method');
      }
      const data = await response.json();
      setCart(data);
      setCurrentStep(4); // Move to payment
    } catch (e: unknown) {
      setPaymentError((e as Error).message || 'Error selecting delivery method');
    } finally {
      setDeliveryUpdating(false);
    }
  };

  const handleFinalizePayment = async () => {
    if (!cart?.email) {
      setPaymentError('Cart information is not ready yet.');
      return;
    }

    setIsSubmitting(true);
    setPaymentError(null);
    setTransactionLoading(true);

    try {
      const totalAmount = cart.totalPrice.gross.amount;
      const response = await fetch('/api/cart/initialize-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: totalAmount,
          paymentGateway: { id: 'QXBwOjI=' },
        }),
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error('Error starting transaction');
      }
      const result = await response.json();
      if (result.errors?.length > 0) {
        throw new Error(result.errors[0].message);
      }
      if (typeof window !== 'undefined') {
        document.cookie = 'checkoutId=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
        localStorage.removeItem('checkoutId');
      }
      setShowConfetti(true);
      setTimeout(() => {
        alert('Your order has been successfully placed! Thank you for your purchase.');
        router.push('/order-success');
      }, 2000);
    } catch (e: unknown) {
      setPaymentError((e as Error).message || 'Error starting transaction');
    } finally {
      setIsSubmitting(false);
      setTransactionLoading(false);
    }
  };

  const isReadyForPayment = useMemo(() => {
    return (
      !emailUpdating &&
      cart?.email &&
      cart?.deliveryMethod?.id &&
      !transactionLoading &&
      !deliveryUpdating &&
      !addressUpdating &&
      !isPhoneVerificationRequired
    );
  }, [emailUpdating, cart, transactionLoading, deliveryUpdating, addressUpdating, isPhoneVerificationRequired]);

  if (isAuthLoading || loading) {
    return (
      <div className="flex justify-center items-center min-h-[calc(100vh-120px)]">
        <Progress value={50} className="w-1/2" /> {/* Enhanced loading with progress bar */}
      </div>
    );
  }

  if (error || !cart) {
    return (
      <div
        className="text-center py-20 opacity-0 animate-fade-in"
      >
        <h2 className="text-xl font-bold text-error-600">{error || 'Shopping cart is empty.'}</h2>
        <Button onClick={() => router.push('/products')} className="mt-4 transition-transform duration-300 hover:scale-105">
          Back to Shop
        </Button>
      </div>
    );
  }

  return (
    <div className="bg-background relative">
      {showConfetti && <Confetti width={window.innerWidth} height={window.innerHeight} recycle={false} />}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 pt-1.5">
        <div className="text-center mb-10">
          <h1
            className="text-3xl font-bold text-text-primary opacity-0 animate-fade-in-up"
            style={{ animationDuration: '500ms' }}
          >
            Complete Purchase Process
          </h1>
          <p className="mt-2 text-text-secondary">Just a few steps left to finalize your order.</p>
        </div>

        <Stepper currentStep={currentStep} className="mb-8">
          <StepperStep>Address</StepperStep>
          <StepperStep>Phone Verification</StepperStep>
          <StepperStep>Delivery Method</StepperStep>
          <StepperStep>Payment Method</StepperStep>
        </Stepper>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            {currentStep === 1 && (
              <ShippingAddressForm
                onAddressUpdate={handleAddressUpdate}
                loading={addressUpdating || isAuthLoading}
              />
            )}
            {currentStep === 2 && isAddressSubmitted && isPhoneVerificationRequired && (
              <div
                key="phone-verification"
                className="opacity-0 animate-slide-in-right"
                style={{ animationDuration: '500ms' }}
              >
                <PhoneVerificationForm phone={addressPhone} onVerified={handlePhoneVerified} />
              </div>
            )}
            {currentStep >= 3 && !isPhoneVerificationRequired && (
              <DeliveryMethods
                checkout={cart}
                onSelect={handleSelectDeliveryMethod}
                loading={deliveryUpdating}
              />
            )}
            {currentStep === 4 && (
              <PaymentMethods selectedMethod={paymentMethod} setSelectedMethod={setPaymentMethod} />
            )}
          </div>

          <div className="lg:col-span-1">
            <OrderSummary checkout={cart} />
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={handleFinalizePayment}
              className="mb-0 rounded-b-none transition-all duration-300 hover:shadow-lg hover:scale-105 disabled:scale-100"
              disabled={!isReadyForPayment || isSubmitting || transactionLoading || currentStep < 4}
            >
              {(!isReadyForPayment || isSubmitting || transactionLoading) ? (
                <>
                  <Icon name="Loader2" size={20} className="animate-spin mr-2" />
                  {!isReadyForPayment ? 'Preparing...' : 'Processing...'}
                </>
              ) : (
                <>
                  <Icon name="ShieldCheck" size={20} className="mr-2" />
                  Pay and Complete Order
                </>
              )}
            </Button>

            {paymentError && (
              <div
                className="mt-4 p-3 bg-error-100 border border-error-300 text-error-800 rounded-md text-center opacity-0 animate-fade-in-up"
                style={{ animationDuration: '300ms' }}
              >
                {paymentError}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CheckoutClient;