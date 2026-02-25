"use client";

import React, { useEffect, useState } from "react";
import Icon from "@/components/AppIcon";
import { useAuth } from "@/contexts/AuthContext";

interface Address {
  id: string;
  title: string;
  fullAddress: string;
  postalCode: string;
  isDefault: boolean;
}

const API_BASE_URL = typeof window === 'undefined'
  ? (process.env.API_BASE_URL || 'http://custom-api:3000')
  : (process.env.NEXT_PUBLIC_API_URL || 'http://api.pixelstack.cloud');

const UserAddresses: React.FC = () => {
  const { accessToken } = useAuth();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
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

        const data = await response.json();

        const transformedAddresses: Address[] = (data.addresses || []).map((addr: Record<string, unknown>) => ({
          id: (addr.id || addr.addressId || '') as string,
          title: (addr.title || addr.label || 'Address') as string,
          fullAddress: `${addr.streetAddress1 || ''} ${addr.streetAddress2 || ''}, ${addr.city || ''}, ${addr.countryArea || ''}`.trim(),
          postalCode: (addr.postalCode || addr.zipCode || 'N/A') as string,
          isDefault: !!(addr.isDefault || addr.isDefaultShippingAddress),
        }));

        setAddresses(transformedAddresses);
      } catch (err) {
        console.error('Error fetching addresses:', err);
        setError('Failed to load addresses');
      } finally {
        setLoading(false);
      }
    };

    fetchAddresses();
  }, [accessToken]);

  if (loading) {
    return (
      <section className="bg-gradient-to-br from-white via-white to-primary-50/10 dark:from-gray-800 dark:via-gray-800 dark:to-primary-950/20 backdrop-blur-xl rounded-3xl shadow-xl shadow-gray-900/5 dark:shadow-primary-500/5 border border-gray-200/50 dark:border-gray-700/50 p-8 mb-6">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-1/4"></div>
          <div className="h-24 bg-gray-200 dark:bg-gray-700 rounded"></div>
        </div>
      </section>
    );
  }

  return (
    <section
      className="bg-gradient-to-br from-white via-white to-primary-50/10 dark:from-gray-800 dark:via-gray-800 dark:to-primary-950/20 backdrop-blur-xl rounded-3xl shadow-xl shadow-gray-900/5 dark:shadow-primary-500/5 border border-gray-200/50 dark:border-gray-700/50 p-8 mb-6 hover:scale-[1.005] hover:-translate-y-0.5 transition-all duration-300"
    >
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4 mb-4">
          <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>
        </div>
      )}

      <div className="flex justify-between items-center mb-6">
        <h3 className="text-xl font-bold text-gray-900 dark:text-white">My Addresses</h3>
        <button
          className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-primary-600 via-primary-500 to-blue-500 text-white rounded-xl text-sm font-semibold shadow-lg shadow-primary-500/30 hover:shadow-xl hover:shadow-primary-500/40 hover:scale-105 hover:-translate-y-0.5 active:scale-95 transition-all duration-200"
        >
          <Icon name="Plus" className="w-4 h-4" />
          Add New Address
        </button>
      </div>

      {addresses.length === 0 ? (
        <div className="text-center py-12">
          <Icon name="MapPin" className="w-16 h-16 mx-auto text-gray-300 dark:text-gray-600 mb-4" />
          <p className="text-gray-500 dark:text-gray-400">No addresses saved</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {addresses.map((address) => (
            <div
              key={address.id}
              className="relative bg-gradient-to-br from-gray-50 to-gray-100/50 dark:from-gray-700/50 dark:to-gray-800/50 rounded-2xl p-5 border border-gray-200/60 dark:border-gray-600/60 shadow-md hover:shadow-xl transition-all duration-300 hover:-translate-y-1 hover:scale-[1.01]"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-primary-100 dark:bg-primary-900 rounded-lg">
                    <Icon name={address.title === "Home" ? "Home" : "Briefcase"} 
                          className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                      {address.title}
                      {address.isDefault && (
                        <span className="text-xs px-2 py-1 bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 rounded-full">
                          Default
                        </span>
                      )}
                    </h4>
                    <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">{address.fullAddress}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Postal Code: {address.postalCode}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    className="p-2 text-gray-500 hover:text-primary-600 dark:text-gray-400 dark:hover:text-primary-400 hover:scale-110 active:scale-90 transition-all"
                  >
                    <Icon name="Edit" className="w-5 h-5" />
                  </button>
                  <button
                    className="p-2 text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400 hover:scale-110 active:scale-90 transition-all"
                  >
                    <Icon name="Trash" className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

export default UserAddresses;
