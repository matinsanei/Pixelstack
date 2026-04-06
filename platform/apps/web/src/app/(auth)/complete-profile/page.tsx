"use client";

import React, { useState, useCallback, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { FiArrowLeft, FiUser, FiCheckCircle } from 'react-icons/fi';
import FingerprintJS from '@fingerprintjs/fingerprintjs';
import toast from 'react-hot-toast';
import api from '@/services/api';
import { useAuth } from '@/core/providers/AuthContext';

interface ApiError {
  response?: {
    data?: {
      message?: string;
    };
  };
  message: string;
}

const CompleteProfileFormContent: React.FC = () => {
  const [username, setUsername] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const searchParams = useSearchParams();
  const router = useRouter();
  const { login } = useAuth();

  const handleSubmit = useCallback(async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!username.trim()) {
      toast.error('Username cannot be empty.');
      return;
    }

    setIsLoading(true);
    try {
      const token = searchParams.get('token');
      if (!token) {
        throw new Error('Profile completion token not found.');
      }

      const fp = await FingerprintJS.load();
      const result = await fp.get();
      const deviceId = result.visitorId;

      const response = await api.post(
        '/auth/complete-profile',
        { username },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'x-device-id': deviceId,
          },
        }
      );

      await login(response.data.accessToken);
      toast.success('Profile completed successfully!');
      router.push('/dashboard');
    } catch (error: unknown) {
      const err = error as ApiError;
      toast.error(err.response?.data?.message || 'Error completing profile.');
      console.error('Complete profile error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [username, searchParams, router, login]);

  return (
    <main className="min-h-screen flex" dir="ltr">
      {/* Left Side - Image */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-gray-900">
        <Image
          src="/auth-bg.jpg"
          alt="Complete profile background"
          fill
          className="object-cover opacity-80"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-br from-blue-600/20 to-purple-600/20" />
        
        {/* Overlay Content */}
        <div className="relative z-10 flex flex-col justify-between p-12 text-white">
          <div>
            <Link href="/" className="inline-flex items-center gap-2 text-white hover:text-blue-200 transition-colors">
              <FiArrowLeft size={20} />
              <span className="font-semibold">Back to home</span>
            </Link>
          </div>

          <div className="max-w-md">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-white/10 backdrop-blur-sm rounded-full mb-6">
              <FiUser size={40} />
            </div>
            <h1 className="text-5xl font-bold mb-6 leading-tight">
              Almost there!
            </h1>
            <p className="text-xl text-gray-200 leading-relaxed">
              Just one more step to complete your profile and access your enterprise dashboard
            </p>
            
            <div className="mt-12 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-white/10 backdrop-blur-sm rounded-xl flex items-center justify-center">
                  <FiCheckCircle size={24} />
                </div>
                <div>
                  <div className="font-semibold">Unique Username</div>
                  <div className="text-sm text-gray-300">Choose your identity</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-white/10 backdrop-blur-sm rounded-xl flex items-center justify-center">
                  <FiCheckCircle size={24} />
                </div>
                <div>
                  <div className="font-semibold">Instant Access</div>
                  <div className="text-sm text-gray-300">Get started immediately</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-white/10 backdrop-blur-sm rounded-xl flex items-center justify-center">
                  <FiCheckCircle size={24} />
                </div>
                <div>
                  <div className="font-semibold">Full Features</div>
                  <div className="text-sm text-gray-300">Access all platform capabilities</div>
                </div>
              </div>
            </div>
          </div>

          <div className="text-sm text-gray-400">
            © {new Date().getFullYear()} PixelStack. All rights reserved.
          </div>
        </div>
      </div>

      {/* Right Side - Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8 bg-gray-50 dark:bg-gray-950">
        <div className="w-full max-w-md">
          {/* Mobile Logo */}
          <div className="lg:hidden mb-8 text-center">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">PixelStack</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-2">Enterprise E-Commerce</p>
          </div>

          {/* Form Card */}
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-xl p-8 border border-gray-200 dark:border-gray-800">
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-full mb-4">
                <FiUser size={32} className="text-blue-600 dark:text-blue-400" />
              </div>
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Complete your profile</h2>
              <p className="text-gray-600 dark:text-gray-400">
                Choose a unique username to get started
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="username" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Username
                </label>
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username"
                  className="w-full px-4 py-3 rounded-xl bg-white dark:bg-gray-800
                           border border-gray-300 dark:border-gray-700
                           text-gray-900 dark:text-white placeholder-gray-500
                           focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
                           transition-all"
                  required
                  autoFocus
                />
                <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                  Use letters, numbers, and underscores only
                </p>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl py-3 px-4 bg-blue-600 hover:bg-blue-700
                         text-white font-semibold shadow-lg hover:shadow-xl
                         transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={isLoading}
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Processing...
                  </span>
                ) : (
                  'Complete Profile & Continue'
                )}
              </button>
            </form>
          </div>

          {/* Footer Links */}
          <div className="mt-8 text-center text-sm text-gray-600 dark:text-gray-400">
            <div className="flex items-center justify-center gap-6">
              <Link href="/privacy" className="hover:text-gray-900 dark:hover:text-white transition-colors">
                Privacy
              </Link>
              <Link href="/terms" className="hover:text-gray-900 dark:hover:text-white transition-colors">
                Terms
              </Link>
              <Link href="/help" className="hover:text-gray-900 dark:hover:text-white transition-colors">
                Help
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};

const CompleteProfilePage: React.FC = () => {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-screen bg-gray-50 dark:bg-gray-950">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading...</p>
        </div>
      </div>
    }>
      <CompleteProfileFormContent />
    </Suspense>
  );
};

export default CompleteProfilePage;