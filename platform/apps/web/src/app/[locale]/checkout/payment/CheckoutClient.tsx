// app/checkout/payment/CheckoutClient.tsx
"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useRouter } from '@/i18n/navigation';
import Button from '@/shared/ui/Button';
import PhoneVerificationForm from './PhoneVerificationForm';
import { CartData, AddressData } from '@/shared/types';
import Input from '@/shared/ui/Input';
import { useAuth } from '@/core/providers/AuthContext';
import Icon from '@/shared/ui/AppIcon';
import { Tooltip } from '@/shared/ui/Tooltip';
import { Progress } from '@/shared/ui/Progress';
import { formatMoney, intlLocale } from '@/lib/format-money';
import { toEnDigits } from '@/lib/digits';
import { CURRENCY } from '@/config/currency';
import { useShop } from '@/core/providers/ShopContext';
import { useTranslations, useLocale } from 'next-intl';

// --- Utility Functions ---

/** Locale-driven money formatter bound to the route locale + shop currency. */
function useFormatAmount(): (amount: number, currency?: string | null) => string {
  const locale = useLocale();
  const shop = useShop();
  return useCallback(
    (amount: number, currency?: string | null) =>
      formatMoney(amount, currency, intlLocale(locale), shop.settings.currency),
    [locale, shop.settings.currency],
  );
}

// --- Enterprise Grade Custom Stepper Component ---
interface CustomStepperProps {
  currentStep: number;
  /** False when the shop disables checkout OTP — the phone step is omitted. */
  showPhone?: boolean;
}

const CustomStepper: React.FC<CustomStepperProps> = ({ currentStep, showPhone = true }) => {
  const t = useTranslations('checkout');
  const steps = [
    { id: 1, label: t('steps.address') },
    ...(showPhone ? [{ id: 2, label: t('steps.phone') }] : []),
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
                    ? 'bg-zinc-900 text-white shadow-sm'
                    : isCompleted
                      ? 'bg-green-500 text-white shadow-green-500/30'
                      : 'bg-gray-300 dark:bg-gray-600 text-gray-500 dark:text-gray-400'
                    }`}
                >
                  {isCompleted ? <Icon name="Check" className="w-5 h-5" /> : step.id}
                </div>
                <span className={`text-xs font-medium mt-2 ${isActive ? 'text-zinc-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'}`}>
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
  error?: string | null;
}

// Shared input style for the shipping address form: higher contrast, larger
// touch target, clearer placeholder text. `text-base` deliberately matches the
// shared Input baseClass (so it wins the cascade) and prevents iOS auto-zoom.
const SHIPPING_INPUT_CLS =
  "w-full h-11 bg-white dark:bg-[#1c1c22] border-gray-300 dark:border-white/15 rounded-xl focus:ring-2 focus:ring-zinc-400 focus:border-transparent transition-all duration-150 placeholder:text-gray-400 dark:placeholder:text-gray-500 dark:text-white text-base px-3.5";

const ShippingAddressForm: React.FC<ShippingAddressFormProps> = ({ onAddressUpdate, loading, accessToken, error }) => {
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
  // Amadast — province/city dropdown (public logistics API)
  const [provinces, setProvinces] = useState<any[]>([]);
  const [cities, setCities] = useState<any[]>([]);
  const [selectedProvince, setSelectedProvince] = useState<string>("");
  const [citiesLoading, setCitiesLoading] = useState(false);

  // Load provinces for Amadast — public, no auth
  useEffect(() => {
    let cancelled = false;
    fetch('/api/logistics/provinces')
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((res) => { if (!cancelled && res.data) setProvinces(res.data); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  // Load cities when province changes
  useEffect(() => {
    if (!selectedProvince) { setCities([]); return; }
    let cancelled = false;
    setCitiesLoading(true);
    fetch(`/api/logistics/cities?provinceId=${encodeURIComponent(selectedProvince)}`)
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((res) => { if (!cancelled) setCities(res.data || []); })
      .catch(() => { if (!cancelled) setCities([]); })
      .finally(() => { if (!cancelled) setCitiesLoading(false); });
    return () => { cancelled = true; };
  }, [selectedProvince]);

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
        <Icon name="MapPin" className="ml-2 text-zinc-900 dark:text-white" size={20} />
        {t('shippingAddress')}
      </h2>

      {/* Saved addresses — pick one to auto-fill the form */}
      {accessToken && savedAddresses.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 flex items-center gap-2">
            <Icon name="Folder" className="text-zinc-700" size={16} />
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
                  className="text-left bg-gray-50 dark:bg-[#2a2a30] border border-gray-200 dark:border-white/5 hover:border-zinc-300 dark:hover:border-white/15 hover:scale-[1.01] rounded-xl p-4 transition-all duration-200 group"
                >
                  <p className="text-sm font-semibold text-gray-900 dark:text-white truncate flex items-center gap-2">
                    <Icon name="MapPin" className="w-3.5 h-3.5 text-zinc-700 shrink-0" />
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
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
            استان <span className="text-red-500">*</span>
          </label>
          <select
            value={selectedProvince}
            onChange={(e) => {
              const v = e.target.value;
              setSelectedProvince(v);
              // reset city when province changes
              setAddress((prev) => ({ ...prev, city: '' }));
              setErrors((prev) => ({ ...prev, city: '' }));
            }}
            className={SHIPPING_INPUT_CLS}
          >
            <option value="">— استان را انتخاب کنید —</option>
            {provinces.map((p: any) => (
              <option key={p.id} value={String(p.id)}>{p.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
            {t('city')} <span className="text-red-500">*</span>
          </label>
          {selectedProvince ? (
            <select
              name="city"
              value={address.city}
              onChange={(e) => {
                setAddress({ ...address, city: e.target.value });
                setErrors({ ...errors, city: '' });
              }}
              className={SHIPPING_INPUT_CLS}
              required
              disabled={citiesLoading}
            >
              <option value="">{citiesLoading ? 'در حال بارگذاری...' : '— شهر را انتخاب کنید —'}</option>
              {cities.map((c: any) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
          ) : (
            <Input
              type="text"
              name="city"
              value={address.city}
              onChange={handleChange}
              className={SHIPPING_INPUT_CLS}
              required
              placeholder={t('cityPlaceholder')}
            />
          )}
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
          className="w-full bg-white dark:bg-[#1c1c22] border-gray-300 dark:border-white/15 rounded-xl focus:ring-2 focus:ring-zinc-400 focus:border-transparent transition-all duration-150 placeholder:text-gray-400 dark:placeholder:text-gray-500 dark:text-white text-base p-3.5 resize-none min-h-[90px]"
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
      {error && (
        <div className="lg:hidden mt-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/30 rounded-xl text-red-800 dark:text-red-300 text-sm text-center">
          {error}
        </div>
      )}
      <Button
        type="submit"
        fullWidth
        disabled={loading}
        className="mt-6 bg-zinc-900 hover:bg-zinc-900 text-white rounded-xl shadow-lg shadow-sm transition-all duration-200 hover:scale-[1.02]"
      >
        {loading ? t('saving') : t('confirmAddress')}
      </Button>
    </form>
  );
};

interface DeliveryMethod {
  id: string;
  name: string;
  price: { amount: number; isPostPaid?: boolean; estimatedDaysMin?: number; estimatedDaysMax?: number };
  isPostPaid?: boolean;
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
  const fmt = useFormatAmount();
  if (!checkout?.availableShippingMethods?.length) {
    if (loading) {
      return (
        <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm rounded-2xl p-8 text-center">
          <div className="flex flex-col items-center gap-3">
            <Icon name="Loader2" className="w-6 h-6 text-zinc-900 animate-spin" />
            <p className="text-sm text-gray-500 dark:text-gray-400">در حال محاسبه هزینه ارسال با آمادست...</p>
          </div>
        </div>
      );
    }
    return (
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 text-center">
        <p className="text-gray-500 dark:text-gray-400">{t('enterAddressFirst')}</p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6">
      <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-6 flex items-center">
        <Icon name="Truck" className="ml-2 text-zinc-900 dark:text-white" size={20} />
        {t('deliveryMethod')}
      </h2>
      <div className="space-y-3" role="radiogroup" aria-label={t('deliveryMethod')}>
        {checkout.availableShippingMethods.map((method: DeliveryMethod) => {
          const isSelected = checkout.deliveryMethod?.id === method.id;
          return (
            <div
              key={method.id}
              role="radio"
              aria-checked={isSelected}
              aria-disabled={loading}
              tabIndex={loading ? -1 : 0}
              onClick={() => !loading && onSelect(method.id)}
              onKeyDown={(e) => {
                if (loading) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(method.id);
                }
              }}
              className={`group relative flex flex-col p-4 border-2 rounded-xl cursor-pointer transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1c1c22] ${isSelected
                ? 'border-zinc-600 dark:border-zinc-500 bg-zinc-50 dark:bg-white/20 shadow-md'
                : 'border-gray-200 dark:border-white/5 hover:border-zinc-300 dark:hover:border-zinc-700 hover:bg-zinc-50/50 dark:hover:bg-white/[0.02] active:scale-[0.99]'
                } ${loading ? 'opacity-60 cursor-not-allowed' : ''}`}
            >
              <div className="flex items-center gap-3 w-full">
                <input
                  type="radio"
                  id={method.id}
                  name="delivery-method"
                  value={method.id}
                  checked={isSelected}
                  onChange={() => onSelect(method.id)}
                  disabled={loading}
                  tabIndex={-1}
                  className="h-4 w-4 shrink-0 accent-zinc-600 text-zinc-900 focus:ring-zinc-400 focus:ring-2 pointer-events-none"
                  aria-hidden="true"
                />
                <div className="flex flex-1 items-center justify-between gap-3 min-w-0">
                  <div className="min-w-0">
                    <span className={`text-sm font-medium truncate block ${isSelected ? 'text-zinc-950 dark:text-zinc-300' : 'text-gray-700 dark:text-gray-300'}`}>
                      {method.name}
                    </span>
                    {(method.price as any)?.isPostPaid || (method as any).isPostPaid ? (
                      <span className="text-xs text-emerald-600 dark:text-emerald-400">پرداخت در محل (پس‌کرایه)</span>
                    ) : (method.price as any)?.estimatedDaysMin ? (
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        {(method.price as any).estimatedDaysMin}-{(method.price as any).estimatedDaysMax} روز کاری
                      </span>
                    ) : null}
                  </div>
                  <span className={`shrink-0 text-sm font-bold ${isSelected ? 'text-zinc-900 dark:text-white' : 'text-gray-900 dark:text-white'}`}>
                    {(method.price as any)?.isPostPaid || (method as any).isPostPaid
                      ? `0 — پس‌کرایه`
                      : fmt(method.price.amount, checkout.currency)}
                  </span>
                </div>
                {isSelected && (
                  <Icon name="CheckCircle" size={18} className="shrink-0 text-zinc-900 dark:text-white" />
                )}
              </div>

              {isSelected && (
                <div
                  className="mt-4 space-y-3 ps-7"
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                >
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
          );
        })}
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
  const renderPaymentCard = (id: string, label: string, description?: string, isSelected?: boolean) => (
    <div
      key={id}
      role="radio"
      aria-checked={!!isSelected}
      tabIndex={0}
      onClick={() => setSelectedMethod(id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setSelectedMethod(id);
        }
      }}
      className={`group relative flex items-center gap-3 p-4 border-2 rounded-xl cursor-pointer transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#1c1c22] ${isSelected
        ? 'border-zinc-600 dark:border-zinc-500 bg-zinc-50 dark:bg-white/20 shadow-md'
        : 'border-gray-200 dark:border-white/5 hover:border-zinc-300 dark:hover:border-zinc-700 hover:bg-zinc-50/50 dark:hover:bg-white/[0.02] active:scale-[0.99]'
        }`}
    >
      <input
        type="radio"
        id={`gw-${id}`}
        name="payment"
        value={id}
        className="h-4 w-4 shrink-0 accent-zinc-600 text-zinc-900 focus:ring-zinc-400 focus:ring-2 pointer-events-none"
        checked={!!isSelected}
        onChange={() => setSelectedMethod(id)}
        tabIndex={-1}
        aria-hidden="true"
      />
      <div className="flex flex-1 items-center justify-between gap-3 min-w-0">
        <div className="min-w-0">
          <p className={`text-sm font-medium leading-tight ${isSelected ? 'text-zinc-950 dark:text-zinc-300' : 'text-gray-700 dark:text-gray-300'}`}>
            {label}
          </p>
          {description && (
            <p className="text-xs text-gray-500 dark:text-gray-400 font-normal mt-0.5 line-clamp-2">{description}</p>
          )}
        </div>
        {isSelected && (
          <Icon name="CheckCircle" size={18} className="shrink-0 text-zinc-900 dark:text-white" />
        )}
      </div>
    </div>
  );

  return (
    <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6">
      <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-6 flex items-center">
        <Icon name="CreditCard" className="ml-2 text-zinc-900 dark:text-white" size={20} />
        {t('paymentMethod')}
      </h2>
      <div className="space-y-3" role="radiogroup" aria-label={t('paymentMethod')}>
        {loading ? (
          <p className="text-gray-500 dark:text-gray-400">{t('loadingPaymentMethods')}</p>
        ) : gateways.length === 0 ? (
          <p className="text-gray-500 dark:text-gray-400">{t('noPaymentMethods')}</p>
        ) : (
          gateways.map((gw) => renderPaymentCard(gw.slug, gw.name, gw.description, selectedMethod === gw.slug))
        )}
        {renderPaymentCard('cod', t('cashOnDelivery'), undefined, selectedMethod === 'cod')}
      </div>
    </div>
  );
};

interface OrderSummaryProps {
  checkout: CartData | null;
  isReadyForPayment: boolean;
  isSubmitting: boolean;
  handleFinalizePayment: () => void;
  paymentError?: string | null;
}

const OrderSummary: React.FC<OrderSummaryProps> = ({ checkout, isReadyForPayment, isSubmitting, handleFinalizePayment, paymentError }) => {
  const t = useTranslations('checkout');
  const fmt = useFormatAmount();
  const undiscountedGross = useMemo(() => {
    if (!checkout?.lines?.length) return 0;
    return checkout.lines.reduce((sum: number, l: any) => {
      const p = l.product;
      if (!p) return sum;
      const unitGross = p.grossPrice ?? p.price ?? 0;
      let unitOriginalGross = 0;
      if (p.originalPriceGross && p.originalPriceGross > 0) unitOriginalGross = p.originalPriceGross;
      else if (p.originalPrice && p.originalPrice > 0) {
        unitOriginalGross = p.originalPrice;
        if (p.grossPrice && p.price && p.price > 0) {
          const taxFactor = p.grossPrice / p.price;
          if (taxFactor > 0.9 && taxFactor < 2) unitOriginalGross = Math.round(p.originalPrice * taxFactor);
        }
      } else unitOriginalGross = unitGross;
      const eff = unitOriginalGross > unitGross ? unitOriginalGross : unitGross;
      return sum + eff * l.quantity;
    }, 0);
  }, [checkout?.lines]);

  if (!checkout) return null;

  // The storefront always shows GROSS (tax-included / final) amounts; the
  // Saleor toggle only controls the VAT breakdown on the product page.
  const subtotalDisplay =
    checkout.grossSubtotal ??
    (checkout.subtotalPrice.gross.amount ?? 0) + (checkout.tax ?? 0);
  const showSeparateTax = false;
  const voucherDiscount = checkout.discount?.amount ?? 0;
  const catalogueDiscount = Math.max(0, undiscountedGross - subtotalDisplay);
  const totalSavings = catalogueDiscount + voucherDiscount;
  const rawShipping = checkout.shippingPrice.gross.amount ?? 0;
  const isPostPaid = !!((checkout as any).isPostPaid || (checkout.deliveryMethod as any)?.isPostPaid);
  const shippingCost = checkout.isFreeShipping ? 0 : isPostPaid ? 0 : rawShipping;

  const ready = isReadyForPayment && !isSubmitting;

  return (
    <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 sticky top-6 flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-6 flex items-center">
          <Icon name="ShoppingBag" className="ml-2 text-zinc-900 dark:text-white" size={20} />
          {t('orderSummary')}
        </h2>
        <div className="space-y-3 text-sm">
          {catalogueDiscount > 0 && (
            <>
              <div className="flex justify-between text-gray-500 dark:text-gray-400">
                <span>مبلغ بدون تخفیف</span>
                <span className="line-through">{fmt(undiscountedGross, checkout.currency)}</span>
              </div>
              <div className="flex justify-between text-amber-600 dark:text-amber-400">
                <span className="flex items-center gap-1.5 font-medium"><Icon name="Percent" size={13} />تخفیف کالاها</span>
                <span className="font-bold">-{fmt(catalogueDiscount, checkout.currency)}</span>
              </div>
            </>
          )}
          <div className="flex justify-between text-gray-600 dark:text-gray-400">
            <span>{t('subtotal')}</span>
            <span className="font-medium text-gray-900 dark:text-white">{fmt(subtotalDisplay, checkout.currency)}</span>
          </div>
          {checkout.isFreeShipping ? (
            <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
              <span className="flex items-center gap-1.5 font-medium"><Icon name="Truck" size={13} />{t('shippingCost')}</span>
              <span className="font-bold">رایگان</span>
            </div>
          ) : isPostPaid ? (
            <div className="flex justify-between text-gray-600 dark:text-gray-400">
              <span className="flex items-center gap-1.5"><Icon name="Truck" size={13} />{t('shippingCost')}</span>
              <span className="font-medium text-gray-900 dark:text-white">
                {fmt(rawShipping, checkout.currency)}{" "}
                <span className="text-xs text-gray-500 dark:text-gray-400">(پس‌کرایه)</span>
              </span>
            </div>
          ) : (
            <div className="flex justify-between text-gray-600 dark:text-gray-400">
              <span>{t('shippingCost')}</span>
              <span className="font-medium text-gray-900 dark:text-white">{fmt(shippingCost, checkout.currency)}</span>
            </div>
          )}
          {voucherDiscount > 0 && (
            <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
              <span className="flex items-center gap-1.5 font-medium"><Icon name="Tag" size={13} />تخفیف {checkout.voucherCode ? `(${checkout.voucherCode})` : ''}</span>
              <span className="font-bold">-{fmt(voucherDiscount, checkout.currency)}</span>
            </div>
          )}
          {showSeparateTax && (
            <div className="flex justify-between text-gray-600 dark:text-gray-400">
              <span>{t('tax')}</span>
              <span className="font-medium text-gray-900 dark:text-white">{fmt(checkout.tax ?? 0, checkout.currency)}</span>
            </div>
          )}
          <div className="flex justify-between text-lg font-bold text-gray-900 dark:text-white pt-4 border-t border-gray-200 dark:border-white/5 mt-2">
            <span>{t('totalAmount')}</span>
            <span className="text-zinc-900 dark:text-white">{fmt(checkout.totalPrice.gross.amount, checkout.currency)}</span>
          </div>
          {totalSavings > 0 && (
            <p className="text-xs text-emerald-600 dark:text-emerald-400 text-end">
              {catalogueDiscount > 0 && voucherDiscount > 0
                ? `${fmt(totalSavings, checkout.currency)} صرفه‌جویی (کالا ${fmt(catalogueDiscount, checkout.currency)} + کد ${fmt(voucherDiscount, checkout.currency)})`
                : `${fmt(totalSavings, checkout.currency)} صرفه‌جویی کردید`}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        {paymentError && (
          <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/30 rounded-xl text-red-800 dark:text-red-300 text-sm text-center" role="alert">
            {paymentError}
          </div>
        )}
        <Button
          size="lg"
          fullWidth
          onClick={handleFinalizePayment}
          disabled={!isReadyForPayment || isSubmitting}
          aria-busy={isSubmitting}
          className={`rounded-xl shadow-lg transition-all duration-200 ${ready
            ? 'bg-zinc-900 hover:bg-zinc-900 text-white shadow-sm hover:shadow-sm hover:scale-[1.02]'
            : 'bg-gray-200 dark:bg-white/10 text-gray-500 dark:text-gray-400 cursor-not-allowed border border-gray-200 dark:border-white/5'
            } ${isSubmitting ? 'opacity-90' : ''} disabled:opacity-60 disabled:cursor-not-allowed`}
        >
          {isSubmitting ? (
            <>
              <Icon name="Loader2" size={20} className="animate-spin me-2" aria-hidden="true" />
              {t('processing')}
            </>
          ) : !isReadyForPayment ? (
            <>
              <Icon name="Lock" size={20} className="me-2 opacity-60" aria-hidden="true" />
              {t('payAndComplete')}
            </>
          ) : (
            <>
              <Icon name="ShieldCheck" size={20} className="me-2" aria-hidden="true" />
              {t('payAndComplete')}
            </>
          )}
        </Button>
        {!isReadyForPayment && !isSubmitting && (
          <p className="text-xs text-center text-gray-500 dark:text-gray-400" aria-live="polite">
            {t('completeInfoToContinue')}
          </p>
        )}
      </div>
    </div>
  );
};

// --- Main Component ---

const CheckoutClient: React.FC = () => {
  const router = useRouter();
  const { user, accessToken, isLoading: isAuthLoading } = useAuth();
  const t = useTranslations('checkout');
  const locale = useLocale();
  // Per-shop checkout policy: shops with requireCheckoutOtp === false skip
  // the phone-OTP step entirely (address → delivery → payment).
  const shop = useShop();
  const otpRequired = shop.settings.requireCheckoutOtp !== false;

  const transformCartResponse = useCallback((result: any, currentCart: CartData | null): CartData => {
    const items = result.data?.items || result.items || [];
    const subtotal = result.data?.subtotal ?? currentCart?.subtotalPrice.gross.amount ?? 0;
    const tax = result.data?.tax ?? currentCart?.tax ?? 0;
    const shipping = result.data?.shippingCost ?? currentCart?.shippingPrice.gross.amount ?? 0;
    const discountAmount = result.data?.discountAmount ?? result.data?.discount?.amount ?? currentCart?.discount?.amount ?? 0;
    const voucherCode = result.data?.voucherCode ?? currentCart?.voucherCode ?? undefined;
    const isFreeShipping = result.data?.isFreeShipping ?? currentCart?.isFreeShipping ?? false;
    const isPostPaid = result.data?.isPostPaid ?? (result.data?.deliveryMethod as any)?.isPostPaid ?? (currentCart as any)?.isPostPaid ?? (currentCart?.deliveryMethod as any)?.isPostPaid ?? false;
    // Post-paid shipping is never included in the prepaid total
    const effectiveShipping = isPostPaid ? 0 : shipping;
    const total = result.data?.total ?? Math.max(0, subtotal + tax + effectiveShipping - discountAmount);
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
      discount: discountAmount > 0 ? { amount: discountAmount } : undefined,
      voucherCode,
      isFreeShipping,
      isPostPaid,
      tax,
      currency: result.data?.currency ?? currentCart?.currency ?? null,
      displayGrossPrices,
      subtotalNet: subtotal,
      grossSubtotal: subtotal + tax,
      totalPrice: { gross: { amount: total } },
    } as any;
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
      // Enterprise: only payment page needs live Amadast quote (withShipping=true);
      // cart-page stays instant. Delivery tab will show spinner while this resolves.
      const response = await fetch('/api/cart?withShipping=true', {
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
      const discountAmount = result.data?.discountAmount ?? 0;
      const voucherCode = result.data?.voucherCode ?? undefined;
      const isFreeShipping = result.data?.isFreeShipping ?? false;
      const isPostPaid = result.data?.isPostPaid ?? (result.data?.deliveryMethod as any)?.isPostPaid ?? false;
      const effectiveShipping = isPostPaid ? 0 : shipping;
      const total = result.data?.total ?? Math.max(0, subtotal + tax + effectiveShipping - discountAmount);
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
        discount: discountAmount > 0 ? { amount: discountAmount } : undefined,
        voucherCode,
        isFreeShipping,
        isPostPaid,
        tax,
        currency: result.data?.currency ?? null,
        displayGrossPrices,
        subtotalNet: subtotal,
        grossSubtotal: subtotal + tax,
        totalPrice: { gross: { amount: total } },
      } as any;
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
          // Do NOT auto-select – user must explicitly choose a gateway.
          // The old code did `setPaymentMethod(list[0].slug)` which made
          // `isReadyForPayment` true immediately after a delivery method was
          // picked (step 3), unlocking the pay button while the user was still
          // on the delivery tab and had never seen the payment options.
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
    if (!otpRequired) return false;
    if (phoneVerifiedLocally) return false;
    if (!user) return true;
    // Only skip OTP when the phone typed in the address step is the same as the
    // account's already-verified phone. A new number must always go through OTP.
    const p = user.authMethods?.phone;
    if (p?.verified && addressPhone && p.number === addressPhone) return false;
    return true;
  }, [user, phoneVerifiedLocally, addressPhone, otpRequired]);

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
      setCurrentStep(otpRequired ? 2 : 3);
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
    setPaymentError(null);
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
      const data = await response.json();
      if (!response.ok || !data.success) {
        const errMsg = data.error || t('errorDelivery');
        throw new Error(errMsg);
      }
      setCart(transformCartResponse(data, cart));
      // Don't auto-advance: explicit Next button moves to payment (better UX & bilingual nav).
    } catch (e: unknown) {
      setPaymentError((e as Error).message || t('errorDelivery'));
    } finally {
      setDeliveryUpdating(false);
    }
  };

  const handleBack = useCallback(() => {
    setPaymentError(null);
    if (currentStep === 4) setCurrentStep(3);
    else if (currentStep === 3) setCurrentStep(otpRequired ? 2 : 1);
    else if (currentStep === 2) setCurrentStep(1);
  }, [currentStep, otpRequired]);

  const handleDeliveryNext = useCallback(() => {
    if (!cart?.deliveryMethod?.id) {
      setPaymentError(t('selectDeliveryToContinue'));
      return;
    }
    setPaymentError(null);
    setCurrentStep(4);
  }, [cart, t]);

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
        // Enterprise conflict UX: the API already synced the cart — show
        // per-line detail and refresh local cart instead of a dead end.
        if (
          (result.code === 'INSUFFICIENT_STOCK' ||
            result.code === 'PRODUCT_UNAVAILABLE' ||
            result.code === 'QUANTITY_LIMIT') &&
          Array.isArray(result.lines) &&
          result.lines.length > 0
        ) {
          const base =
            result.code === 'PRODUCT_UNAVAILABLE'
              ? t('productUnavailable')
              : result.code === 'QUANTITY_LIMIT'
                ? t('quantityLimit')
                : t('stockConflict');
          const detail = result.lines
            .map((l: any) => {
              if (l.action === 'review') return t('stockReview', { name: l.productName });
              return Number(l.available) > 0
                ? t('stockAdjusted', { name: l.productName, count: l.available })
                : t('stockRemoved', { name: l.productName });
            })
            .join('؛ ');
          fetchCart();
          throw new Error(`${base} — ${detail}`);
        }
        if (
          result.code === 'INSUFFICIENT_STOCK' ||
          result.code === 'PRODUCT_UNAVAILABLE' ||
          result.code === 'QUANTITY_LIMIT'
        ) {
          // No per-line detail — still show localized copy, never raw codes.
          fetchCart();
          throw new Error(
            result.code === 'PRODUCT_UNAVAILABLE'
              ? t('productUnavailable')
              : result.code === 'QUANTITY_LIMIT'
                ? t('quantityLimit')
                : t('stockConflict')
          );
        }
        throw new Error(result.error || t('errorStarting'));
      }

      const redirectUrl = result.data?.redirectUrl;
      const transactionId = result.data?.transactionId;

      if (redirectUrl) {
        window.location.href = redirectUrl;
      } else if (transactionId) {
        // Gatesways without redirect (e.g. Cash On Delivery) will enter here
        // Keep the shopper's active locale so the confirmation page stays in
        // the same language as the checkout flow.
        router.push(`/order-success?txId=${transactionId}`, { locale });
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
    // Pay is only allowed on the payment step (step 4) with an explicit
    // gateway choice. The previous check unlocked the button right after a
    // delivery method was selected (still on step 3) because gateways were
    // auto-selected to the first entry.
    return (
      currentStep === 4 &&
      !emailUpdating &&
      !!cart?.deliveryMethod?.id &&
      !transactionLoading &&
      !deliveryUpdating &&
      !addressUpdating &&
      !isPhoneVerificationRequired &&
      paymentMethod !== ''
    );
  }, [currentStep, emailUpdating, cart, transactionLoading, deliveryUpdating, addressUpdating, isPhoneVerificationRequired, paymentMethod]);

  if (isAuthLoading || loading) {
    return (
      <div className="bg-white dark:bg-[#101015] min-h-[calc(100vh-120px)] flex items-center justify-center pb-20 transition-colors duration-300">
        <div className="flex flex-col items-center space-y-6">

          <div className="relative w-16 h-16">
            <div className="absolute inset-0 rounded-full border-4 border-zinc-200/30 border-t-purple-600 animate-spin"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <Icon name="ShoppingBag" className="w-6 h-6 text-zinc-900 dark:text-white" />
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
        <Button onClick={() => router.push('/products')} className="bg-zinc-900 hover:bg-zinc-900 text-white rounded-xl shadow-lg shadow-sm transition-all duration-200 hover:scale-[1.02]">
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

        <CustomStepper currentStep={currentStep} showPhone={otpRequired} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            {currentStep === 1 && (
              <div className="space-y-4">
                <ShippingAddressForm onAddressUpdate={handleAddressUpdate} loading={addressUpdating || isAuthLoading} accessToken={accessToken} error={paymentError} />
              </div>
            )}
            {currentStep === 2 && isAddressSubmitted && isPhoneVerificationRequired && (
              <div className="space-y-4">
                <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8">
                  <PhoneVerificationForm phone={addressPhone} onVerified={handlePhoneVerified} />
                </div>
                {/* Bilingual Prev: back to address */}
                <div className="flex justify-start">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={handleBack}
                    className="gap-2 border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1c1c22] hover:bg-gray-50 dark:hover:bg-white/5 text-gray-700 dark:text-gray-300 rounded-xl px-5"
                  >
                    <Icon name={locale === 'fa' ? 'ArrowRight' : 'ArrowLeft'} size={16} className="shrink-0" />
                    {t('prevStep')}
                  </Button>
                </div>
              </div>
            )}
            {currentStep === 2 && isAddressSubmitted && !isPhoneVerificationRequired && (
              <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 space-y-6">
                <div className="flex items-center gap-3">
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
                {/* Bilingual navigation: Prev + Next */}
                <div className="flex gap-3">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={handleBack}
                    className="flex-1 sm:flex-none gap-2 border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1c1c22] hover:bg-gray-50 dark:hover:bg-white/5 text-gray-700 dark:text-gray-300 rounded-xl px-5"
                  >
                    <Icon name={locale === 'fa' ? 'ArrowRight' : 'ArrowLeft'} size={16} className="shrink-0" />
                    {t('prevStep')}
                  </Button>
                  <Button
                    type="button"
                    onClick={handleContinueVerifiedPhone}
                    className="flex-1 bg-zinc-900 hover:bg-zinc-900 text-white rounded-xl shadow-lg shadow-sm gap-2"
                  >
                    {t('continueToDelivery')}
                    <Icon name={locale === 'fa' ? 'ArrowLeft' : 'ArrowRight'} size={16} className="shrink-0" />
                  </Button>
                </div>
              </div>
            )}
            {currentStep === 3 && !isPhoneVerificationRequired && (
              <div className="space-y-4">
                {/* Inline error banner — visible on mobile before sidebar. No role="alert"
                    here: the OrderSummary alert is the single live region for this error. */}
                {paymentError && (
                  <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/30 rounded-xl text-red-800 dark:text-red-300 text-sm text-center">
                    {paymentError}
                  </div>
                )}
                <DeliveryMethods
                  checkout={cart}
                  onSelect={handleSelectDeliveryMethod}
                  loading={loading || deliveryUpdating}
                  deliveryNotes={deliveryNotes}
                  setDeliveryNotes={setDeliveryNotes}
                  customCarrierName={customCarrierName}
                  setCustomCarrierName={setCustomCarrierName}
                />
                {/* Bilingual Prev / Next for delivery */}
                <div className="flex gap-3">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={handleBack}
                    className="flex-1 sm:flex-none gap-2 border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1c1c22] hover:bg-gray-50 dark:hover:bg-white/5 text-gray-700 dark:text-gray-300 rounded-xl px-5"
                  >
                    <Icon name={locale === 'fa' ? 'ArrowRight' : 'ArrowLeft'} size={16} className="shrink-0" />
                    {t('prevStep')}
                  </Button>
                  <Button
                    type="button"
                    onClick={handleDeliveryNext}
                    disabled={!cart?.deliveryMethod?.id || deliveryUpdating}
                    className={`flex-1 gap-2 rounded-xl px-5 shadow-lg transition-all ${cart?.deliveryMethod?.id && !deliveryUpdating
                      ? 'bg-zinc-900 hover:bg-zinc-900 text-white shadow-sm'
                      : 'bg-gray-200 dark:bg-white/10 text-gray-500 dark:text-gray-400 cursor-not-allowed border border-gray-200 dark:border-white/5'
                      }`}
                  >
                    {t('nextStep')}
                    <Icon name={locale === 'fa' ? 'ArrowLeft' : 'ArrowRight'} size={16} className="shrink-0" />
                  </Button>
                </div>
                {!cart?.deliveryMethod?.id && (
                  <p className="text-xs text-center text-gray-500 dark:text-gray-400">{t('selectDeliveryToContinue')}</p>
                )}
              </div>
            )}
            {currentStep === 4 && (
              <div className="space-y-4">
                <PaymentMethods selectedMethod={paymentMethod} setSelectedMethod={setPaymentMethod} gateways={gateways} loading={gatewaysLoading} />
                {/* Bilingual Prev + hint for payment */}
                <div className="flex gap-3">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={handleBack}
                    className="flex-1 sm:flex-none gap-2 border border-gray-200 dark:border-white/10 bg-white dark:bg-[#1c1c22] hover:bg-gray-50 dark:hover:bg-white/5 text-gray-700 dark:text-gray-300 rounded-xl px-5"
                  >
                    <Icon name={locale === 'fa' ? 'ArrowRight' : 'ArrowLeft'} size={16} className="shrink-0" />
                    {t('prevStep')}
                  </Button>
                  <div className="hidden sm:flex flex-1 items-center justify-center text-xs text-gray-500 dark:text-gray-400 border border-dashed border-gray-200 dark:border-white/10 rounded-xl px-4">
                    {paymentMethod ? t('payAndComplete') : t('selectPaymentToContinue')}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-1 space-y-4">
            <OrderSummary
              checkout={cart}
              isReadyForPayment={!!isReadyForPayment}
              isSubmitting={isSubmitting}
              handleFinalizePayment={handleFinalizePayment}
              // One live region at a time: on the payment step the error sits
              // right above Pay; before that the inline banner next to the form
              // action shows it. Rendering both would announce it twice.
              paymentError={currentStep === 4 ? paymentError : null}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default CheckoutClient;
