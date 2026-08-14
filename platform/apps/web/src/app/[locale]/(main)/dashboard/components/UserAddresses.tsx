"use client";

import React, { useEffect, useState } from "react";
import Icon from "@/shared/ui/AppIcon";
import { useAuth } from "@/core/providers/AuthContext";
import { useTranslations } from "next-intl";

interface Address {
  id: string;
  /** Display title — full name if set, otherwise "recently used" fallback */
  title: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  addressLine1?: string;
  city?: string;
  phone?: string;
  postalCode?: string;
  isDefault: boolean;
}

const API_BASE_URL = typeof window === 'undefined'
  ? (process.env.API_BASE_URL || 'http://custom-api:3000')
  : (process.env.NEXT_PUBLIC_API_URL || '');

interface NewAddress {
  firstName: string;
  lastName: string;
  city: string;
  phone: string;
  exactAddress: string;
  postalCode: string;
}

const EMPTY_FORM: NewAddress = {
  firstName: '',
  lastName: '',
  city: '',
  phone: '',
  exactAddress: '',
  postalCode: '',
};

const UserAddresses: React.FC = () => {
  const t = useTranslations("dashboard.addresses");
  const { accessToken } = useAuth();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newAddress, setNewAddress] = useState<NewAddress>(EMPTY_FORM);

  const fetchAddresses = async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/addresses`, {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch addresses');
      }

      const responseData = await response.json();

      // Map backend fields → display shape. The title falls back to
      // "(Recently used)" when the user didn't set a name.
      const transformedAddresses: Address[] = (responseData.data || []).map((addr: Record<string, unknown>) => ({
        id: (addr.id || '') as string,
        fullName: (addr.fullName || '') as string,
        firstName: (addr.firstName || '') as string,
        lastName: (addr.lastName || '') as string,
        addressLine1: (addr.addressLine1 || '') as string,
        city: (addr.city || '') as string,
        phone: (addr.phone || '') as string,
        postalCode: (addr.postalCode || '') as string,
        title: (addr.label || addr.fullName || '') as string,
        isDefault: !!(addr.isDefault),
      }));

      setAddresses(transformedAddresses);
    } catch (err) {
      console.error('Error fetching addresses:', err);
      setError(t('loadError'));
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAddress = async () => {
    if (
      !newAddress.firstName.trim() ||
      !newAddress.lastName.trim() ||
      !newAddress.city.trim() ||
      !newAddress.exactAddress.trim() ||
      !newAddress.postalCode.trim()
    ) {
      setError(t('requiredFields'));
      return;
    }

    setCreating(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/api/addresses`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          firstName: newAddress.firstName,
          lastName: newAddress.lastName,
          city: newAddress.city,
          phone: newAddress.phone,
          exactAddress: newAddress.exactAddress,
          postalCode: newAddress.postalCode,
          country: 'IR',
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to create address');
      }

      setNewAddress(EMPTY_FORM);
      setShowCreateModal(false);
      await fetchAddresses();
    } catch (err) {
      console.error('Error creating address:', err);
      setError(err instanceof Error ? err.message : t('failedCreate'));
    } finally {
      setCreating(false);
    }
  };

  useEffect(() => {
    fetchAddresses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  // اسکلتون لودینگ
  if (loading) {
    return (
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6">
        <div className="animate-pulse space-y-6">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
            <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-1/4"></div>
            <div className="h-9 bg-gray-200 dark:bg-gray-700 rounded-xl w-36"></div>
          </div>
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div key={i} className="bg-gray-50 dark:bg-[#2a2a30] rounded-2xl p-4 border border-gray-200 dark:border-white/5">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3 flex-1">
                    <div className="w-10 h-10 rounded-xl bg-gray-200 dark:bg-gray-700"></div>
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
                      <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-2/3"></div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <div className="w-8 h-8 bg-gray-200 dark:bg-gray-700 rounded-lg"></div>
                    <div className="w-8 h-8 bg-gray-200 dark:bg-gray-700 rounded-lg"></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6 opacity-0 animate-fade-in transition-colors duration-300">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-6">
        <div>
          <h3 className="text-xl font-bold text-gray-900 dark:text-white">{t('title')}</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t('manageAddresses')}</p>
        </div>
        <button
          onClick={() => setShowCreateModal(!showCreateModal)}
          className="flex items-center justify-center gap-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-sm font-semibold shadow-lg shadow-purple-500/30 hover:shadow-xl hover:shadow-purple-500/40 hover:scale-105 active:scale-95 transition-all duration-200"
        >
          <Icon name={showCreateModal ? "X" : "Plus"} className="w-4 h-4" />
          {showCreateModal ? t('cancel') : t('addNew')}
        </button>
      </div>

      {/* Create Address Form - Inline */}
      {showCreateModal && (
        <div className="mb-6 p-6 bg-gray-50 dark:bg-[#2a2a30] rounded-2xl border border-purple-200 dark:border-purple-900/30">
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-3 mb-4 text-sm text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  {t('firstNameLabel')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={newAddress.firstName}
                  onChange={(e) => setNewAddress({ ...newAddress, firstName: e.target.value })}
                  placeholder={t('firstNamePlaceholder')}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-[#1c1c22] text-gray-900 dark:text-white text-sm placeholder:text-gray-400 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-shadow"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  {t('lastNameLabel')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={newAddress.lastName}
                  onChange={(e) => setNewAddress({ ...newAddress, lastName: e.target.value })}
                  placeholder={t('lastNamePlaceholder')}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-[#1c1c22] text-gray-900 dark:text-white text-sm placeholder:text-gray-400 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-shadow"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  {t('cityLabel')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={newAddress.city}
                  onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                  placeholder={t('cityPlaceholder')}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-[#1c1c22] text-gray-900 dark:text-white text-sm placeholder:text-gray-400 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-shadow"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  {t('phoneLabel')}
                </label>
                <input
                  type="tel"
                  value={newAddress.phone}
                  onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                  placeholder={t('phonePlaceholder')}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-[#1c1c22] text-gray-900 dark:text-white text-sm placeholder:text-gray-400 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-shadow"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                {t('exactAddressLabel')} <span className="text-red-500">*</span>
              </label>
              <textarea
                value={newAddress.exactAddress}
                onChange={(e) => setNewAddress({ ...newAddress, exactAddress: e.target.value })}
                placeholder={t('exactAddressPlaceholder')}
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-[#1c1c22] text-gray-900 dark:text-white text-sm placeholder:text-gray-400 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-shadow resize-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                {t('zipLabel')} <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={newAddress.postalCode}
                onChange={(e) => setNewAddress({ ...newAddress, postalCode: e.target.value })}
                placeholder={t('zipPlaceholder')}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-[#1c1c22] text-gray-900 dark:text-white text-sm placeholder:text-gray-400 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-shadow"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-3 mt-2">
              <button
                onClick={handleCreateAddress}
                disabled={creating}
                className="px-6 py-2.5 bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-purple-500/30"
              >
                {creating ? t('adding') : t('addAddress')}
              </button>
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  setError(null);
                }}
                className="px-6 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                {t('cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {addresses.length === 0 ? (
        <div className="text-center py-12">
          <div className="w-16 h-16 mx-auto bg-gray-100 dark:bg-[#2a2a30] rounded-2xl flex items-center justify-center mb-4">
            <Icon name="MapPin" className="w-8 h-8 text-gray-400 dark:text-gray-500" />
          </div>
          <p className="text-gray-500 dark:text-gray-400">{t('noAddresses')}</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {addresses.map((address) => {
            const title = address.title || t('recentlyUsed');
            const detail = [address.addressLine1, address.city].filter(Boolean).join(', ');
            return (
              <div
                key={address.id}
                className="bg-gray-50 dark:bg-[#2a2a30] border border-gray-200 dark:border-white/5 rounded-2xl p-4 md:p-5 hover:scale-[1.01] transition-all duration-300"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="p-2.5 bg-purple-100 dark:bg-purple-900/30 rounded-xl shrink-0">
                      <Icon name="MapPin" className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2 flex-wrap">
                        {title}
                        {address.isDefault && (
                          <span className="text-xs px-2 py-1 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded-full border border-purple-200 dark:border-purple-900/30">
                            {t('default')}
                          </span>
                        )}
                      </h4>
                      {detail && (
                        <p className="text-sm text-gray-600 dark:text-gray-300 mt-1 break-words">{detail}</p>
                      )}
                      {address.phone && (
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t('phoneLabel')}: {address.phone}</p>
                      )}
                      {address.postalCode && (
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t('postalCode')} {address.postalCode}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2 sm:shrink-0">
                    <button
                      className="p-2 text-gray-400 hover:text-purple-600 dark:hover:text-purple-400 hover:scale-110 active:scale-90 transition-all"
                    >
                      <Icon name="Edit" className="w-5 h-5" />
                    </button>
                    <button
                      className="p-2 text-gray-400 hover:text-red-500 hover:scale-110 active:scale-90 transition-all"
                    >
                      <Icon name="Trash" className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default UserAddresses;
