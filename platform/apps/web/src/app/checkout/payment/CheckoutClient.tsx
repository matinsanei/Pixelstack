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
import { Tooltip } from '@/shared/ui/Tooltip';
import { Progress } from '@/shared/ui/Progress';

// Lazy load Confetti - only loads when needed (on success)
const Confetti = dynamic(() => import('react-confetti'), { ssr: false });

// --- Utility Functions ---

const formatUSD = (amount: number) => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(amount);
};

// --- Enterprise Grade Custom Stepper Component ---
interface CustomStepperProps {
  currentStep: number;
}

const CustomStepper: React.FC<CustomStepperProps> = ({ currentStep }) => {
  const steps = [
    { id: 1, label: 'Address' },
    { id: 2, label: 'Phone' },
    { id: 3, label: 'Delivery' },
    { id: 4, label: 'Payment' },
  ];

  return (
    <div className="mb-8 w-full">
      <div className="flex items-center justify-between w-full max-w-md mx-auto">
        {steps.map((step, index) => {
          const isActive = currentStep === step.id;
          const isCompleted = currentStep > step.id;
          
          return (
            <React.Fragment key={step.id}>
              <div className="flex flex-col items-center relative">
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center text-sm font-bold transition-all duration-300 shadow-md border border-white/10 m-1.5 ${
                    isActive
                      ? 'bg-purple-600 text-white shadow-purple-500/30'
                      : isCompleted
                      ? 'bg-green-500 text-white shadow-green-500/30'
                      : 'bg-gray-300 dark:bg-gray-600 text-gray-500 dark:text-gray-400'
                  }`}
                >
                  {isCompleted ? <Icon name="Check" className="w-5 h-5" /> : step.id}
                </div>
                <span className={`text-xs font-medium mt-2 ${isActive ? 'text-purple-600 dark:text-purple-400' : 'text-gray-500 dark:text-gray-400'}`}>
                  {step.label}
                </span>
              </div>
              
              {index < steps.length - 1 && (
                <div className="flex-1 h-1 bg-gray-300 dark:bg-gray-600 mx-2 rounded-full relative">
                  <div 
                    className={`absolute top-0 left-0 h-full rounded-full transition-all duration-500 ${
                      isCompleted ? 'bg-green-500 w-full' : 'bg-gray-200 dark:bg-gray-700 w-0'
                    }`}
                  />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

// --- Sub-components ---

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
    country: 'US',
    phone: '',
  });

  const [errors, setErrors] = useState<Partial<AddressData>>({});

  const validate = () => {
    const newErrors: Partial<AddressData> = {};
    if (!address.firstName) newErrors.firstName = 'First name is required';
    if (!address.lastName) newErrors.lastName = 'Last name is required';
    if (!address.city) newErrors.city = 'City is required';
    if (!address.phone || !/^\+?1?\d{10,15}$/.test(address.phone)) newErrors.phone = 'Enter a valid phone number (e.g., +1 234 567 890)';
    if (!address.streetAddress1) newErrors.streetAddress1 = 'Exact address is required';
    if (!address.postalCode || !/^\d{5}(-\d{4})?$/.test(address.postalCode)) newErrors.postalCode = 'Enter a valid ZIP code (e.g., 12345 or 12345-6789)';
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
      className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6"
    >
      <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-6 flex items-center">
        <Icon name="MapPin" className="ml-2 text-purple-600 dark:text-purple-400" size={20} />
        1. Shipping Address
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
            First Name <span className="text-red-500">*</span>
          </label>
          <Input
            type="text"
            name="firstName"
            value={address.firstName}
            onChange={handleChange}
            className="w-full bg-gray-50 dark:bg-[#2a2a30] border-gray-200 dark:border-white/5 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-shadow dark:text-white"
            required
            placeholder="John"
          />
          {errors.firstName && <p className="text-red-500 text-xs mt-1 font-medium">{errors.firstName}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
            Last Name <span className="text-red-500">*</span>
          </label>
          <Input
            type="text"
            name="lastName"
            value={address.lastName}
            onChange={handleChange}
            className="w-full bg-gray-50 dark:bg-[#2a2a30] border-gray-200 dark:border-white/5 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-shadow dark:text-white"
            required
            placeholder="Doe"
          />
          {errors.lastName && <p className="text-red-500 text-xs mt-1 font-medium">{errors.lastName}</p>}
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
            City <span className="text-red-500">*</span>
          </label>
          <Input
            type="text"
            name="city"
            value={address.city}
            onChange={handleChange}
            className="w-full bg-gray-50 dark:bg-[#2a2a30] border-gray-200 dark:border-white/5 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-shadow dark:text-white"
            required
            placeholder="New York"
          />
          {errors.city && <p className="text-red-500 text-xs mt-1 font-medium">{errors.city}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
            Phone Number (for coordination)
          </label>
          <Tooltip content="Phone number is used for order notifications">
            <Input
              type="tel"
              name="phone"
              value={address.phone}
              onChange={handleChange}
              className="w-full bg-gray-50 dark:bg-[#2a2a30] border-gray-200 dark:border-white/5 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-shadow dark:text-white"
              placeholder="+1 234 567 890"
            />
          </Tooltip>
          {errors.phone && <p className="text-red-500 text-xs mt-1 font-medium">{errors.phone}</p>}
        </div>
      </div>
      <div className="mt-5">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
          Exact Address <span className="text-red-500">*</span>
        </label>
        <textarea
          name="streetAddress1"
          value={address.streetAddress1}
          onChange={handleChange}
          className="w-full bg-gray-50 dark:bg-[#2a2a30] border border-gray-200 dark:border-white/5 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-shadow p-3 resize-none min-h-[80px] dark:text-white"
          required
          placeholder="123 Main Street, Suite 4B"
        />
        {errors.streetAddress1 && <p className="text-red-500 text-xs mt-1 font-medium">{errors.streetAddress1}</p>}
      </div>
      <div className="mt-5">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
          ZIP / Postal Code <span className="text-red-500">*</span>
        </label>
        <Input
          type="text"
          name="postalCode"
          value={address.postalCode}
          onChange={handleChange}
          className="w-full bg-gray-50 dark:bg-[#2a2a30] border-gray-200 dark:border-white/5 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-shadow dark:text-white"
          required
          placeholder="10001"
        />
        {errors.postalCode && <p className="text-red-500 text-xs mt-1 font-medium">{errors.postalCode}</p>}
      </div>
        <Button
          type="submit"
          fullWidth
          disabled={loading}
          className="mt-6 bg-purple-600 hover:bg-purple-500 text-white rounded-xl shadow-lg shadow-purple-500/30 transition-all duration-200 hover:scale-[1.02]"
        >
          {loading ? 'Saving...' : 'Confirm and Save Address'}
        </Button>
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
  if (!checkout?.availableShippingMethods?.length) {
    return (
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 text-center">
        <p className="text-gray-500 dark:text-gray-400">Please enter your address first to see delivery methods.</p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6">
      <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-6 flex items-center">
        <Icon name="Truck" className="ml-2 text-purple-600 dark:text-purple-400" size={20} />
        3. Delivery Method
      </h2>
      <div className="space-y-3">
        {checkout.availableShippingMethods.map((method: DeliveryMethod) => (
          <div
            key={method.id}
            className={`flex items-center p-4 border-2 rounded-xl cursor-pointer transition-all duration-300 ${
              checkout.deliveryMethod?.id === method.id
                ? 'border-purple-600 dark:border-purple-400 bg-purple-50 dark:bg-purple-900/20 shadow-md'
                : 'border-gray-200 dark:border-white/5 hover:border-purple-300 dark:hover:border-purple-800'
            }`}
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
              className="form-radio text-purple-600 dark:text-purple-400 focus:ring-purple-500"
            />
            <label htmlFor={method.id} className="ml-3 flex justify-between w-full text-gray-700 dark:text-gray-300 font-medium cursor-pointer">
              <span>{method.name}</span>
              <span className="font-bold text-gray-900 dark:text-white">{formatUSD(method.price.amount)}</span>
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
  <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6">
    <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-6 flex items-center">
      <Icon name="CreditCard" className="ml-2 text-purple-600 dark:text-purple-400" size={20} />
      4. Payment Method
    </h2>
    <div className="space-y-3">
      <div
        className={`flex items-center p-4 border-2 rounded-xl cursor-pointer transition-all duration-300 ${
          selectedMethod === 'card'
            ? 'border-purple-600 dark:border-purple-400 bg-purple-50 dark:bg-purple-900/20 shadow-md'
            : 'border-gray-200 dark:border-white/5 hover:border-purple-300 dark:hover:border-purple-800'
        }`}
        onClick={() => setSelectedMethod('card')}
      >
        <input
          type="radio"
          id="credit-card"
          name="payment"
          value="card"
          className="form-radio text-purple-600 dark:text-purple-400 focus:ring-purple-500"
          checked={selectedMethod === 'card'}
          onChange={() => setSelectedMethod('card')}
        />
        <label htmlFor="credit-card" className="ml-3 text-gray-700 dark:text-gray-300 font-medium cursor-pointer">
          Online Payment (Secure Gateway)
        </label>
      </div>
      <div
        className={`flex items-center p-4 border-2 rounded-xl cursor-pointer transition-all duration-300 ${
          selectedMethod === 'cod'
            ? 'border-purple-600 dark:border-purple-400 bg-purple-50 dark:bg-purple-900/20 shadow-md'
            : 'border-gray-200 dark:border-white/5 hover:border-purple-300 dark:hover:border-purple-800'
        }`}
        onClick={() => setSelectedMethod('cod')}
      >
        <input
          type="radio"
          id="cash-on-delivery"
          name="payment"
          value="cod"
          className="form-radio text-purple-600 dark:text-purple-400 focus:ring-purple-500"
          checked={selectedMethod === 'cod'}
          onChange={() => setSelectedMethod('cod')}
        />
        <label htmlFor="cash-on-delivery" className="ml-3 text-gray-700 dark:text-gray-300 font-medium cursor-pointer">
          Cash on Delivery (for some areas)
        </label>
      </div>
    </div>
  </div>
);

interface OrderSummaryProps {
  checkout: CartData | null;
  isReadyForPayment: boolean;
  isSubmitting: boolean;
  handleFinalizePayment: () => void;
}

const OrderSummary: React.FC<OrderSummaryProps> = ({ checkout, isReadyForPayment, isSubmitting, handleFinalizePayment }) => {
  if (!checkout) return null;

  return (
    <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 sticky top-6 flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-6 flex items-center">
          <Icon name="ShoppingBag" className="ml-2 text-purple-600 dark:text-purple-400" size={20} />
          Order Summary
        </h2>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between text-gray-600 dark:text-gray-400">
            <span>Subtotal</span>
            <span className="font-medium text-gray-900 dark:text-white">{formatUSD(checkout.subtotalPrice.gross.amount)}</span>
          </div>
          <div className="flex justify-between text-gray-600 dark:text-gray-400">
            <span>Shipping Cost</span>
            <span className="font-medium text-gray-900 dark:text-white">{formatUSD(checkout.shippingPrice.gross.amount)}</span>
          </div>
          <div className="flex justify-between text-lg font-bold text-gray-900 dark:text-white pt-4 border-t border-gray-200 dark:border-white/5 mt-2">
            <span>Total Amount</span>
            <span className="text-purple-600 dark:text-purple-400">{formatUSD(checkout.totalPrice.gross.amount)}</span>
          </div>
        </div>
      </div>

      <Button
        size="lg"
        fullWidth
        onClick={handleFinalizePayment}
        disabled={!isReadyForPayment || isSubmitting}
        className={`rounded-xl shadow-lg transition-all duration-200 disabled:opacity-70 disabled:pointer-events-none ${
          isReadyForPayment && !isSubmitting
            ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-purple-500/30 hover:shadow-purple-500/40 hover:scale-[1.02]'
            : 'bg-gray-300 dark:bg-gray-600 text-gray-500 dark:text-gray-400 cursor-not-allowed'
        }`}
      >
        {!isReadyForPayment || isSubmitting ? (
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
    </div>
  );
};

// --- Main Component ---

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

  const getCheckoutId = () => {
    const cookieCheckoutId = document.cookie.split('; ').find(row => row.startsWith('checkoutId='))?.split('=')[1];
    return cookieCheckoutId || (typeof window !== 'undefined' ? localStorage.getItem('checkoutId') : null);
  };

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

  useEffect(() => {
    if (!isAuthLoading) {
      fetchCart();
    }
  }, [isAuthLoading, fetchCart]);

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
      setCurrentStep(2);
    } catch (e: unknown) {
      setPaymentError((e as Error).message || 'Error saving address or email');
    } finally {
      setAddressUpdating(false);
      setEmailUpdating(false);
    }
  };

  const handlePhoneVerified = () => {
    fetchCart();
    setCurrentStep(3);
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
      setCurrentStep(4);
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
          paymentGateway: { id: 'QXBwOjI=' }, // Example ID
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
      <div className="bg-white dark:bg-[#101015] min-h-[calc(100vh-120px)] flex items-center justify-center pb-20 transition-colors duration-300">
        <div className="flex flex-col items-center space-y-6">
     
          <div className="relative w-16 h-16">
            <div className="absolute inset-0 rounded-full border-4 border-purple-200/30 border-t-purple-600 animate-spin"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <Icon name="ShoppingBag" className="w-6 h-6 text-purple-600 dark:text-purple-400" />
            </div>
          </div>
          
    
          <p className="text-lg font-medium text-gray-700 dark:text-gray-300 animate-pulse">
            Loading your checkout details...
          </p>
        </div>
      </div>
    );
  }

  if (error || !cart) {
    return (
      <div className="text-center py-20 max-w-md mx-auto">
        <h2 className="text-xl font-bold text-red-600 mb-4">{error || 'Shopping cart is empty.'}</h2>
        <Button onClick={() => router.push('/products')} className="bg-purple-600 hover:bg-purple-500 text-white rounded-xl shadow-lg shadow-purple-500/30 transition-all duration-200 hover:scale-[1.02]">
          Back to Shop
        </Button>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#101015] min-h-screen relative pb-20 transition-colors duration-300">
      {showConfetti && <Confetti width={window.innerWidth} height={window.innerHeight} recycle={false} />}
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pt-4">
        <div className="text-center mb-8 mt-20">
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white">
            Complete Purchase Process
          </h1>
          <p className="mt-2 text-gray-500 dark:text-gray-400 text-lg">
            Just a few steps left to finalize your order.
          </p>
        </div>

        <CustomStepper currentStep={currentStep} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            {currentStep === 1 && (
              <ShippingAddressForm onAddressUpdate={handleAddressUpdate} loading={addressUpdating || isAuthLoading} />
            )}
            {currentStep === 2 && isAddressSubmitted && isPhoneVerificationRequired && (
              <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6">
                <PhoneVerificationForm phone={addressPhone} onVerified={handlePhoneVerified} />
              </div>
            )}
            {currentStep >= 3 && !isPhoneVerificationRequired && (
              <DeliveryMethods checkout={cart} onSelect={handleSelectDeliveryMethod} loading={deliveryUpdating} />
            )}
            {currentStep === 4 && (
              <PaymentMethods selectedMethod={paymentMethod} setSelectedMethod={setPaymentMethod} />
            )}
          </div>

          <div className="lg:col-span-1 space-y-4">
            <OrderSummary 
              checkout={cart} 
              isReadyForPayment={!!isReadyForPayment}
              isSubmitting={isSubmitting} 
              handleFinalizePayment={handleFinalizePayment}
            />
            
            {paymentError && (
              <div className="mt-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/30 rounded-xl text-red-800 dark:text-red-300 text-center">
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