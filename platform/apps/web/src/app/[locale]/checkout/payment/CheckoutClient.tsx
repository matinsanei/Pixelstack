// app/checkout/payment/CheckoutClient.tsx
"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/shared/ui/Button';
import PhoneVerificationForm from './PhoneVerificationForm';
import { CartData, AddressData } from '@/shared/types';
import Input from '@/shared/ui/Input';
import { useAuth } from '@/core/providers/AuthContext';
import Icon from '@/shared/ui/AppIcon';
import { Tooltip } from '@/shared/ui/Tooltip';
import { Progress } from '@/shared/ui/Progress';
import { formatMoney } from '@/lib/format-money';
import { toEnDigits } from '@/lib/digits';
import { CURRENCY } from '@/config/currency';
import { useTranslations, useLocale } from 'next-intl';

// --- Utility Functions ---

// Storefront prices render in fa (Persian digits + display currency label).
const formatAmount = (amount: number, currency?: string | null) =>
  formatMoney(amount, currency, 'fa-IR');

// --- Enterprise Grade Custom Stepper Component ---
interface CustomStepperProps {
  currentStep: number;
}

const CustomStepper: React.FC<CustomStepperProps> = ({ currentStep }) => {
  const t = useTranslations('checkout');
  const steps = [
    { id: 1, label: t('steps.address') },
    { id: 2, label: t('steps.phone') },
    { id: 3, label: t('steps.delivery') },
    { id: 4, label: t('steps.payment') },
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
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center text-sm font-bold transition-all duration-300 shadow-md border border-white/10 m-1.5 ${isActive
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
                    className={`absolute top-0 left-0 h-full rounded-full transition-all duration-500 ${isCompleted ? 'bg-green-500 w-full' : 'bg-gray-200 dark:bg-gray-700 w-0'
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
  accessToken?: string | null;
}

// Shared input style for the shipping address form: higher contrast, larger
// touch target, clearer placeholder text. `text-base` deliberately matches the
// shared Input baseClass (so it wins the cascade) and prevents iOS auto-zoom.
const SHIPPING_INPUT_CLS =
  "w-full h-11 bg-white dark:bg-[#1c1c22] border-gray-300 dark:border-white/15 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-150 placeholder:text-gray-400 dark:placeholder:text-gray-500 dark:text-white text-base px-3.5";

const ShippingAddressForm: React.FC<ShippingAddressFormProps> = ({ onAddressUpdate, loading, accessToken }) => {
  const t = useTranslations('checkout');
  const API_BASE_URL = typeof window === 'undefined'
    ? (process.env.API_BASE_URL || 'http://custom-api:3000')
    : (process.env.NEXT_PUBLIC_API_URL || '');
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
  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(false);

  // Load the user's saved addresses (from the dashboard) so they can pick one.
  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setAddressesLoading(true);
    fetch(`${API_BASE_URL}/api/addresses`, {
      headers: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    })
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((res) => { if (!cancelled) setSavedAddresses(res.data || []); })
      .catch(() => { if (!cancelled) setSavedAddresses([]); })
      .finally(() => { if (!cancelled) setAddressesLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  const applySavedAddress = (a: any) => {
    setAddress({
      firstName: a.firstName || '',
      lastName: a.lastName || '',
      streetAddress1: a.addressLine1 || a.exactAddress || '',
      city: a.city || '',
      postalCode: toEnDigits(a.postalCode || ''),
      country: 'IR',
      phone: toEnDigits(a.phone || ''),
    });
    setErrors({});
  };

  const validate = () => {
    const newErrors: Partial<AddressData> = {};
    if (!address.firstName) newErrors.firstName = t('firstNameRequired');
    if (!address.lastName) newErrors.lastName = t('lastNameRequired');
    if (!address.city) newErrors.city = t('cityRequired');
    if (!address.phone || !/^\+?\d{7,15}$/.test(toEnDigits(address.phone).replace(/\s/g, ''))) newErrors.phone = t('phoneRequired');
    if (!address.streetAddress1) newErrors.streetAddress1 = t('addressRequired');
    const postal = toEnDigits(address.postalCode);
    if (!address.postalCode || !/^\d{5,10}$/.test(postal)) newErrors.postalCode = t('zipRequired');
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    let value = e.target.value;
    if (e.target.name === 'phone' || e.target.name === 'postalCode') {
      value = toEnDigits(value);
    }
    setAddress({ ...address, [e.target.name]: value });
    setErrors({ ...errors, [e.target.name]: '' });
  };

  // Persist the entered address to the user's account so future checkouts
  // can pre-fill it. Fire-and-forget: never blocks or fails the checkout.
  const saveAddressToAccount = (data: AddressData) => {
    if (!accessToken) return;
    const normalize = (v?: string | null) => (v || '').replace(/\s+/g, ' ').trim();
    const isDuplicate = savedAddresses.some((a: any) =>
      normalize(a.phone) === normalize(data.phone) &&
      normalize(a.postalCode) === normalize(data.postalCode) &&
      normalize(a.city) === normalize(data.city) &&
      normalize(a.addressLine1 || a.exactAddress) === normalize(data.streetAddress1)
    );
    if (isDuplicate) return;
    fetch(`${API_BASE_URL}/api/addresses`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: data.firstName,
        lastName: data.lastName,
        city: data.city,
        phone: data.phone,
        exactAddress: data.streetAddress1,
        postalCode: data.postalCode,
        country: data.country || 'IR',
      }),
    }).catch(() => { });
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (validate()) {
      onAddressUpdate({
        ...address,
        phone: toEnDigits(address.phone),
        postalCode: toEnDigits(address.postalCode),
      });
      saveAddressToAccount(address);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6"
    >
      <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-6 flex items-center">
        <Icon name="MapPin" className="ml-2 text-purple-600 dark:text-purple-400" size={20} />
        {t('shippingAddress')}
      </h2>

      {/* Saved addresses — pick one to auto-fill the form */}
      {accessToken && savedAddresses.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 flex items-center gap-2">
            <Icon name="Folder" className="text-purple-500" size={16} />
            {t('savedAddresses')}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {savedAddresses.map((a: any) => {
              const title = a.label || a.fullName || [a.firstName, a.lastName].filter(Boolean).join(' ') || t('recentlyUsed');
              const detail = [a.addressLine1, a.city].filter(Boolean).join(', ');
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => applySavedAddress(a)}
                  className="text-left bg-gray-50 dark:bg-[#2a2a30] border border-gray-200 dark:border-white/5 hover:border-purple-300 dark:hover:border-purple-500/40 hover:scale-[1.01] rounded-xl p-4 transition-all duration-200 group"
                >
                  <p className="text-sm font-semibold text-gray-900 dark:text-white truncate flex items-center gap-2">
                    <Icon name="MapPin" className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                    {title}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 break-words">{detail}</p>
                </button>
              );
            })}
          </div>
          <div className="mt-4 text-center text-xs text-gray-400 dark:text-gray-500">— {t('orEnterNew')} —</div>
        </div>
      )}
      {addressesLoading && (
        <div className="text-xs text-gray-400 dark:text-gray-500 mb-4">{t('loadingSavedAddresses')}</div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
            {t('firstName')} <span className="text-red-500">*</span>
          </label>
          <Input
            type="text"
            name="firstName"
            value={address.firstName}
            onChange={handleChange}
            className={SHIPPING_INPUT_CLS}
            required
            placeholder={t('firstNamePlaceholder')}
          />
          {errors.firstName && <p className="text-red-500 text-xs mt-1 font-medium">{errors.firstName}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
            {t('lastName')} <span className="text-red-500">*</span>
          </label>
          <Input
            type="text"
            name="lastName"
            value={address.lastName}
            onChange={handleChange}
            className={SHIPPING_INPUT_CLS}
            required
            placeholder={t('lastNamePlaceholder')}
          />
          {errors.lastName && <p className="text-red-500 text-xs mt-1 font-medium">{errors.lastName}</p>}
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
            {t('city')} <span className="text-red-500">*</span>
          </label>
          <Input
            type="text"
            name="city"
            value={address.city}
            onChange={handleChange}
            className={SHIPPING_INPUT_CLS}
            required
            placeholder={t('cityPlaceholder')}
          />
          {errors.city && <p className="text-red-500 text-xs mt-1 font-medium">{errors.city}</p>}
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
            {t('phoneLabel')}
          </label>
          <Tooltip content={t('phoneTooltip')}>
            <Input
              type="tel"
              name="phone"
              value={address.phone}
              onChange={handleChange}
              className={SHIPPING_INPUT_CLS}
              placeholder={t('phonePlaceholder')}
            />
          </Tooltip>
          {errors.phone && <p className="text-red-500 text-xs mt-1 font-medium">{errors.phone}</p>}
        </div>
      </div>
      <div className="mt-5">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
          {t('exactAddress')} <span className="text-red-500">*</span>
        </label>
        <textarea
          name="streetAddress1"
          value={address.streetAddress1}
          onChange={handleChange}
          className="w-full bg-white dark:bg-[#1c1c22] border-gray-300 dark:border-white/15 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-150 placeholder:text-gray-400 dark:placeholder:text-gray-500 dark:text-white text-base p-3.5 resize-none min-h-[90px]"
          required
          placeholder={t('exactAddressPlaceholder')}
        />
        {errors.streetAddress1 && <p className="text-red-500 text-xs mt-1 font-medium">{errors.streetAddress1}</p>}
      </div>
      <div className="mt-5">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
          {t('zipCode')} <span className="text-red-500">*</span>
        </label>
        <Input
          type="text"
          name="postalCode"
          value={address.postalCode}
          onChange={handleChange}
          className={SHIPPING_INPUT_CLS}
          required
          placeholder={t('zipPlaceholder')}
        />
        {errors.postalCode && <p className="text-red-500 text-xs mt-1 font-medium">{errors.postalCode}</p>}
      </div>
      <Button
        type="submit"
        fullWidth
        disabled={loading}
        className="mt-6 bg-purple-600 hover:bg-purple-500 text-white rounded-xl shadow-lg shadow-purple-500/30 transition-all duration-200 hover:scale-[1.02]"
      >
        {loading ? t('saving') : t('confirmAddress')}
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
  deliveryNotes: string;
  setDeliveryNotes: (val: string) => void;
  customCarrierName: string;
  setCustomCarrierName: (val: string) => void;
}

const DeliveryMethods: React.FC<DeliveryMethodsProps> = ({ checkout, onSelect, loading, deliveryNotes, setDeliveryNotes, customCarrierName, setCustomCarrierName }) => {
  const t = useTranslations('checkout');
  if (!checkout?.availableShippingMethods?.length) {
    return (
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 text-center">
        <p className="text-gray-500 dark:text-gray-400">{t('enterAddressFirst')}</p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6">
      <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-6 flex items-center">
        <Icon name="Truck" className="ml-2 text-purple-600 dark:text-purple-400" size={20} />
        {t('deliveryMethod')}
      </h2>
      <div className="space-y-3">
        {checkout.availableShippingMethods.map((method: DeliveryMethod) => (
          <div
            key={method.id}
            className={`flex flex-col p-4 border-2 rounded-xl transition-all duration-300 ${checkout.deliveryMethod?.id === method.id
              ? 'border-purple-600 dark:border-purple-400 bg-purple-50 dark:bg-purple-900/20 shadow-md'
              : 'border-gray-200 dark:border-white/5 hover:border-purple-300 dark:hover:border-purple-800'
              }`}
          >
            <div className="flex items-center cursor-pointer w-full" onClick={() => onSelect(method.id)}>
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
                <span className="font-bold text-gray-900 dark:text-white">{formatAmount(method.price.amount, checkout.currency)}</span>
              </label>
            </div>

            {checkout.deliveryMethod?.id === method.id && (
              <div className="mt-4 pl-7 space-y-3">
                <Input
                  type="text"
                  placeholder="زمان تحویل یا توضیحات اضافه (اختیاری)"
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  className={SHIPPING_INPUT_CLS}
                  disabled={loading}
                />

                {(method.name.includes('باربری') || method.name.toLowerCase().includes('freight')) && (
                  <Input
                    type="text"
                    placeholder="نام باربری دلخواه شما - مثلا تیپاکس، پست ویژه و... (اختیاری)"
                    value={customCarrierName}
                    onChange={(e) => setCustomCarrierName(e.target.value)}
                    className={SHIPPING_INPUT_CLS}
                    disabled={loading}
                  />
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

interface PaymentGateway {
  id: string;
  slug: string;
  name: string;
  description?: string;
}

interface PaymentMethodsProps {
  selectedMethod: string;
  setSelectedMethod: (method: string) => void;
  gateways: PaymentGateway[];
  loading: boolean;
}

const PaymentMethods: React.FC<PaymentMethodsProps> = ({ selectedMethod, setSelectedMethod, gateways, loading }) => {
  const t = useTranslations('checkout');
  return (
    <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6">
      <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-6 flex items-center">
        <Icon name="CreditCard" className="ml-2 text-purple-600 dark:text-purple-400" size={20} />
        {t('paymentMethod')}
      </h2>
      <div className="space-y-3">
        {loading ? (
          <p className="text-gray-500 dark:text-gray-400">{t('loadingPaymentMethods')}</p>
        ) : gateways.length === 0 ? (
          <p className="text-gray-500 dark:text-gray-400">{t('noPaymentMethods')}</p>
        ) : (
          gateways.map((gw) => (
            <div
              key={gw.slug}
              className={`flex items-center p-4 border-2 rounded-xl cursor-pointer transition-all duration-300 ${selectedMethod === gw.slug
                ? 'border-purple-600 dark:border-purple-400 bg-purple-50 dark:bg-purple-900/20 shadow-md'
                : 'border-gray-200 dark:border-white/5 hover:border-purple-300 dark:hover:border-purple-800'
                }`}
              onClick={() => setSelectedMethod(gw.slug)}
            >
              <input
                type="radio"
                id={`gw-${gw.slug}`}
                name="payment"
                value={gw.slug}
                className="form-radio text-purple-600 dark:text-purple-400 focus:ring-purple-500"
                checked={selectedMethod === gw.slug}
                onChange={() => setSelectedMethod(gw.slug)}
              />
              <label htmlFor={`gw-${gw.slug}`} className="ml-3 text-gray-700 dark:text-gray-300 font-medium cursor-pointer">
                {gw.name}
                {gw.description && (
                  <span className="block text-xs text-gray-500 dark:text-gray-400 font-normal mt-0.5">{gw.description}</span>
                )}
              </label>
            </div>
          ))
        )}
        <div
          className={`flex items-center p-4 border-2 rounded-xl cursor-pointer transition-all duration-300 ${selectedMethod === 'cod'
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
            {t('cashOnDelivery')}
          </label>
        </div>
      </div>
    </div>
  );
};

interface OrderSummaryProps {
  checkout: CartData | null;
  isReadyForPayment: boolean;
  isSubmitting: boolean;
  handleFinalizePayment: () => void;
}

const OrderSummary: React.FC<OrderSummaryProps> = ({ checkout, isReadyForPayment, isSubmitting, handleFinalizePayment }) => {
  const t = useTranslations('checkout');
  if (!checkout) return null;

  // The storefront always shows GROSS (tax-included / final) amounts; the
  // Saleor toggle only controls the VAT breakdown on the product page.
  const subtotalDisplay =
    checkout.grossSubtotal ??
    (checkout.subtotalPrice.gross.amount ?? 0) + (checkout.tax ?? 0);
  const showSeparateTax = false;

  return (
    <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 sticky top-6 flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-6 flex items-center">
          <Icon name="ShoppingBag" className="ml-2 text-purple-600 dark:text-purple-400" size={20} />
          {t('orderSummary')}
        </h2>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between text-gray-600 dark:text-gray-400">
            <span>{t('subtotal')}</span>
            <span className="font-medium text-gray-900 dark:text-white">{formatAmount(subtotalDisplay, checkout.currency)}</span>
          </div>
          <div className="flex justify-between text-gray-600 dark:text-gray-400">
            <span>{t('shippingCost')}</span>
            <span className="font-medium text-gray-900 dark:text-white">{formatAmount(checkout.shippingPrice.gross.amount, checkout.currency)}</span>
          </div>
          {showSeparateTax && (
            <div className="flex justify-between text-gray-600 dark:text-gray-400">
              <span>{t('tax')}</span>
              <span className="font-medium text-gray-900 dark:text-white">{formatAmount(checkout.tax ?? 0, checkout.currency)}</span>
            </div>
          )}
          <div className="flex justify-between text-lg font-bold text-gray-900 dark:text-white pt-4 border-t border-gray-200 dark:border-white/5 mt-2">
            <span>{t('totalAmount')}</span>
            <span className="text-purple-600 dark:text-purple-400">{formatAmount(checkout.totalPrice.gross.amount, checkout.currency)}</span>
          </div>
        </div>
      </div>

      <Button
        size="lg"
        fullWidth
        onClick={handleFinalizePayment}
        disabled={!isReadyForPayment || isSubmitting}
        className={`rounded-xl shadow-lg transition-all duration-200 disabled:opacity-70 disabled:pointer-events-none ${isReadyForPayment && !isSubmitting
          ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-purple-500/30 hover:shadow-purple-500/40 hover:scale-[1.02]'
          : 'bg-gray-300 dark:bg-gray-600 text-gray-500 dark:text-gray-400 cursor-not-allowed'
          }`}
      >
        {!isReadyForPayment || isSubmitting ? (
          <>
            <Icon name="Loader2" size={20} className="animate-spin mr-2" />
            {!isReadyForPayment ? t('preparing') : t('processing')}
          </>
        ) : (
          <>
            <Icon name="ShieldCheck" size={20} className="mr-2" />
            {t('payAndComplete')}
          </>
        )}
      </Button>
    </div>
  );
};

// --- Main Component ---

const CheckoutClient: React.FC = () => {
  const router = useRouter();
  const { user, accessToken, isLoading: isAuthLoading } = useAuth();
  const t = useTranslations('checkout');
  const locale = useLocale();

  const transformCartResponse = useCallback((result: any, currentCart: CartData | null): CartData => {
    const items = result.data?.items || result.items || [];
    const subtotal = result.data?.subtotal ?? currentCart?.subtotalPrice.gross.amount ?? 0;
    const tax = result.data?.tax ?? currentCart?.tax ?? 0;
    const shipping = result.data?.shippingCost ?? currentCart?.shippingPrice.gross.amount ?? 0;
    const total = result.data?.total ?? (subtotal + tax + shipping);
    const displayGrossPrices = result.data?.displayGrossPrices ?? currentCart?.displayGrossPrices ?? true;
    return {
      id: 'local-cart',
      lines: items,
      isGuest: result.data?.isGuest ?? true,
      userId: result.data?.userId,
      email: result.data?.email || currentCart?.email || undefined,
      shippingAddress: result.data?.shippingAddress || currentCart?.shippingAddress || undefined,
      deliveryMethod: result.data?.deliveryMethod || currentCart?.deliveryMethod || undefined,
      availableShippingMethods: result.data?.availableShippingMethods || currentCart?.availableShippingMethods || [],
      subtotalPrice: { gross: { amount: subtotal } },
      shippingPrice: { gross: { amount: shipping } },
      tax,
      currency: result.data?.currency ?? currentCart?.currency ?? null,
      displayGrossPrices,
      subtotalNet: subtotal,
      grossSubtotal: subtotal + tax,
      totalPrice: { gross: { amount: total } },
    };
  }, []);

  const [paymentMethod, setPaymentMethod] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [isAddressSubmitted, setIsAddressSubmitted] = useState(false);
  const [addressPhone, setAddressPhone] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [customCarrierName, setCustomCarrierName] = useState('');
  const [cart, setCart] = useState<CartData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [emailUpdating, setEmailUpdating] = useState(false);
  const [transactionLoading, setTransactionLoading] = useState(false);
  const [deliveryUpdating, setDeliveryUpdating] = useState(false);
  const [addressUpdating, setAddressUpdating] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [gateways, setGateways] = useState<PaymentGateway[]>([]);
  const [gatewaysLoading, setGatewaysLoading] = useState(true);
  const [phoneVerifiedLocally, setPhoneVerifiedLocally] = useState(false);

  // Stable client reference for the whole checkout session — created once on
  // mount and reused across Pay retries so a double-click / back+re-submit
  // sends the same idempotency key to the server on every attempt.
  const clientRefIdRef = useRef<string | null>(null);

  const fetchCart = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/cart', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { 'Authorization': `Bearer ${accessToken}` } : {}),
        },
        credentials: 'include',
      });
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error(t('noCart'));
        }
        throw new Error(t('cartError'));
      }
      const result = await response.json();
      const items = result.data?.items || result.items || [];
      const subtotal = result.data?.subtotal ?? 0;
      const tax = result.data?.tax ?? 0;
      const shipping = result.data?.shippingCost ?? 0;
      const total = result.data?.total ?? (subtotal + tax + shipping);
      const displayGrossPrices = result.data?.displayGrossPrices ?? true;
      const data: CartData = {
        id: 'local-cart',
        lines: items,
        isGuest: result.data?.isGuest ?? true,
        userId: result.data?.userId,
        email: result.data?.email || undefined,
        shippingAddress: result.data?.shippingAddress || undefined,
        deliveryMethod: result.data?.deliveryMethod || undefined,
        availableShippingMethods: result.data?.availableShippingMethods || [],
        subtotalPrice: { gross: { amount: subtotal } },
        shippingPrice: { gross: { amount: shipping } },
        tax,
        currency: result.data?.currency ?? null,
        displayGrossPrices,
        subtotalNet: subtotal,
        grossSubtotal: subtotal + tax,
        totalPrice: { gross: { amount: total } },
      };
      setCart(data);
      setLoading(false);
      setError(null);
    } catch (e: unknown) {
      setError((e as Error).message || t('cartError'));
      setLoading(false);
      setCart(null);
    }
  }, [accessToken, t]);

  useEffect(() => {
    if (!isAuthLoading) {
      fetchCart();
      fetch('/api/payments/gateways')
        .then(r => r.json())
        .then(data => {
          const list = data.data || data.gateways || [];
          setGateways(list);
          if (list.length > 0) setPaymentMethod(list[0].slug);
        })
        .catch(() => setGateways([]))
        .finally(() => setGatewaysLoading(false));
    }
  }, [isAuthLoading, fetchCart]);

  // Initialise the checkout-session idempotency key exactly once per mount.
  useEffect(() => {
    if (!clientRefIdRef.current) {
      clientRefIdRef.current = `ref-${Date.now()}-${Math.random().toString(36).substring(2, 10)}`;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isPhoneVerificationRequired = useMemo(() => {
    if (phoneVerifiedLocally) return false;
    if (!user) return true;
    // Only skip OTP when the phone typed in the address step is the same as the
    // account's already-verified phone. A new number must always go through OTP.
    const p = user.authMethods?.phone;
    if (p?.verified && addressPhone && p.number === addressPhone) return false;
    return true;
  }, [user, phoneVerifiedLocally, addressPhone]);

  // Account phone that is already verified in the DB (shown on the phone tab
  // instead of the OTP form when no verification is needed). Only shown when it
  // matches the phone entered in the address step.
  const verifiedAccountPhone = useMemo(() => {
    if (phoneVerifiedLocally) return addressPhone;
    if (!user) return null;
    const p = user.authMethods?.phone;
    if (!p?.verified || !addressPhone || p.number !== addressPhone) return null;
    return p.number;
  }, [user, phoneVerifiedLocally, addressPhone]);

  const handleAddressUpdate = async (address: AddressData) => {
    setAddressPhone(address.phone);
    setAddressUpdating(true);
    try {
      if (user?.authMethods?.email?.email && cart?.email !== user.authMethods.email.email) {
        setEmailUpdating(true);
        const emailResponse = await fetch('/api/cart/email', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(accessToken ? { 'Authorization': `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify({ email: user.authMethods.email.email }),
          credentials: 'include',
        });
        if (!emailResponse.ok) {
          throw new Error(t('errorEmail'));
        }
        setEmailUpdating(false);
      }
      const addressResponse = await fetch('/api/cart/shipping-address', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { 'Authorization': `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({ address }),
        credentials: 'include',
      });
      if (!addressResponse.ok) {
        throw new Error(t('errorAddress'));
      }
      const data = await addressResponse.json();
      setCart(transformCartResponse(data, cart));
      setIsAddressSubmitted(true);
      setCurrentStep(2);
    } catch (e: unknown) {
      setPaymentError((e as Error).message || t('errorAddressOrEmail'));
    } finally {
      setAddressUpdating(false);
      setEmailUpdating(false);
    }
  };

  const handlePhoneVerified = () => {
    setPhoneVerifiedLocally(true);
    fetchCart();
    setCurrentStep(3);
  };

  const handleContinueVerifiedPhone = () => {
    fetchCart();
    setCurrentStep(3);
  };

  const handleSelectDeliveryMethod = async (deliveryMethodId: string) => {
    setDeliveryUpdating(true);
    try {
      const response = await fetch('/api/cart/delivery-method', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { 'Authorization': `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({ deliveryMethodId }),
        credentials: 'include',
      });
      if (!response.ok) {
        throw new Error(t('errorDelivery'));
      }
      const data = await response.json();
      setCart(transformCartResponse(data, cart));
      setCurrentStep(4);
    } catch (e: unknown) {
      setPaymentError((e as Error).message || t('errorDelivery'));
    } finally {
      setDeliveryUpdating(false);
    }
  };

  const handleFinalizePayment = async () => {
    if (!cart) {
      setPaymentError(t('cartNotReady'));
      return;
    }



    if (!paymentMethod) {
      setPaymentError(t('selectPaymentMethod'));
      return;
    }

    setIsSubmitting(true);
    setPaymentError(null);
    setTransactionLoading(true);

    const clientRefId = clientRefIdRef.current!;

    try {
      const response = await fetch('/api/payments/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { 'Authorization': `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({
          gatewaySlug: paymentMethod,
          // Persist the storefront locale on the transaction so the gateway
          // callback redirects back to the same-language order-success page.
          locale,
          // Payment amounts stay in the STORED (source) currency — the display
          // layer converts to Toman for the user, the gateway charges Rial.
          currency: CURRENCY.sourceCode,
          shippingAddress: cart.shippingAddress || {},
          clientReferenceId: clientRefId,
          customMetadata: {
            deliveryNotes,
            customCarrierName,
            ...(paymentMethod === 'cod' ? { secret_payment_type: 'Cash On Delivery' } : {})
          }
        }),
        credentials: 'include',
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || t('errorStarting'));
      }

      const redirectUrl = result.data?.redirectUrl;
      const transactionId = result.data?.transactionId;

      if (redirectUrl) {
        window.location.href = redirectUrl;
      } else if (transactionId) {
        // Gatesways without redirect (e.g. Cash On Delivery) will enter here
        router.push(`/${locale}/order-success?txId=${transactionId}`);
      } else {
        throw new Error(t('noRedirectUrl'));
      }
    } catch (e: unknown) {
      setPaymentError((e as Error).message || t('errorStarting'));
    } finally {
      setIsSubmitting(false);
      setTransactionLoading(false);
    }
  };

  const isReadyForPayment = useMemo(() => {
    return (
      !emailUpdating &&
      cart?.deliveryMethod?.id &&
      !transactionLoading &&
      !deliveryUpdating &&
      !addressUpdating &&
      !isPhoneVerificationRequired &&
      paymentMethod !== ''
    );
  }, [emailUpdating, cart, transactionLoading, deliveryUpdating, addressUpdating, isPhoneVerificationRequired, paymentMethod]);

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
            {t('loadingCheckout')}
          </p>
        </div>
      </div>
    );
  }

  if (error || !cart) {
    return (
      <div className="text-center py-20 max-w-md mx-auto">
        <h2 className="text-xl font-bold text-red-600 mb-4">{error || t('cartEmpty')}</h2>
        <Button onClick={() => router.push('/products')} className="bg-purple-600 hover:bg-purple-500 text-white rounded-xl shadow-lg shadow-purple-500/30 transition-all duration-200 hover:scale-[1.02]">
          {t('backToShop')}
        </Button>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#101015] min-h-screen relative pb-20 transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pt-4">
        <div className="text-center mb-8 mt-20">
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white">
            {t('completePurchase')}
          </h1>
          <p className="mt-2 text-gray-500 dark:text-gray-400 text-lg">
            {t('fewStepsLeft')}
          </p>
        </div>

        <CustomStepper currentStep={currentStep} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            {currentStep === 1 && (
              <ShippingAddressForm onAddressUpdate={handleAddressUpdate} loading={addressUpdating || isAuthLoading} accessToken={accessToken} />
            )}
            {currentStep === 2 && isAddressSubmitted && isPhoneVerificationRequired && (
              <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6">
                <PhoneVerificationForm phone={addressPhone} onVerified={handlePhoneVerified} />
              </div>
            )}
            {currentStep === 2 && isAddressSubmitted && !isPhoneVerificationRequired && (
              <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-9 h-9 rounded-xl bg-green-50 dark:bg-green-500/10 flex items-center justify-center shrink-0">
                    <Icon name="ShieldCheck" className="w-5 h-5 text-green-600 dark:text-green-400" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-gray-900 dark:text-white">
                      {t('phoneVerification')}
                    </h2>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      {t('verifiedPhoneContinue', { phone: verifiedAccountPhone ?? '' })}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  fullWidth
                  onClick={handleContinueVerifiedPhone}
                  className="bg-purple-600 hover:bg-purple-500 text-white rounded-xl shadow-lg shadow-purple-500/25"
                >
                  {t('continueToDelivery')}
                </Button>
              </div>
            )}
            {currentStep >= 3 && !isPhoneVerificationRequired && (
              <DeliveryMethods
                checkout={cart}
                onSelect={handleSelectDeliveryMethod}
                loading={deliveryUpdating}
                deliveryNotes={deliveryNotes}
                setDeliveryNotes={setDeliveryNotes}
                customCarrierName={customCarrierName}
                setCustomCarrierName={setCustomCarrierName}
              />
            )}
            {currentStep === 4 && (
              <PaymentMethods selectedMethod={paymentMethod} setSelectedMethod={setPaymentMethod} gateways={gateways} loading={gatewaysLoading} />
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